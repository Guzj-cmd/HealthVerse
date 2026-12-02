"""Loopback-only relative inverse depth for images and persistent per-frame video jobs."""
import argparse
import base64
import io
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

os.environ.setdefault("MKL_THREADING_LAYER", "SEQUENTIAL")
os.environ.setdefault("HF_HUB_OFFLINE", "1")

from dense_jobs import DenseJobs, route_jobs, MAX_UPLOAD
from video_timeline import video_timeline
from high_resolution_depth import refine_depth

import numpy as np
import torch
from PIL import Image, UnidentifiedImageError
from transformers import AutoImageProcessor, AutoModelForDepthEstimation


MODEL = "depth-anything/Depth-Anything-V2-Small-hf"
PROFILE = "depth-anything-v2-small-fixed6-v1"
GRID_WIDTH = 160
SCALE = 6.0
ORIGINS = {"http://localhost:8080", "http://127.0.0.1:8080"}
MAX_BYTES = 6 * 1024 * 1024


class Estimator:
    def __init__(self, directory):
        torch.set_num_threads(min(5, max(1, (os.cpu_count() or 4) // 2)))
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.processor = AutoImageProcessor.from_pretrained(directory, local_files_only=True)
        self.model = AutoModelForDepthEstimation.from_pretrained(directory, local_files_only=True)
        self.model.eval().to(self.device)
        self.lock = threading.Lock()

    @torch.inference_mode()
    def predict_patch(self, image):
        width, height = image.size
        # Retain aspect ratio, including portrait videos. Bound the transformer token count.
        scale = min(1.0, 518 / min(width, height), 700 / max(width, height))
        dimensions = {key: max(14, round(n * scale / 14) * 14)
                      for key, n in (("height", height), ("width", width))}
        inputs = self.processor(images=image, return_tensors="pt", size=dimensions,
                                keep_aspect_ratio=False).to(self.device)
        raw = self.model(**inputs).predicted_depth[0].clamp_min(0)
        if not torch.isfinite(raw).all().item():
            raise RuntimeError("depth prediction contains nonfinite values")
        return raw.cpu().numpy(), dimensions

    def predict_grid(self, image):
        width, height = image.size
        raw, dimensions = self.predict_patch(image)
        tiles = 0
        if max(width,height)>700 or min(width,height)>518:
            raw, tiles = refine_depth(image, raw, lambda crop: self.predict_patch(crop)[0])
        encoded = np.rint(65535 * (raw / (raw + SCALE))).astype("<u2")
        info = {"model": MODEL, "profile": PROFILE, "modelWidth": dimensions["width"],
                "modelHeight": dimensions["height"], "depthWidth": raw.shape[1], "depthHeight": raw.shape[0],
                "sourceWidth": width, "sourceHeight": height, "encoding": "uint16-le", "nativeTiles":tiles,
                "nearIsLarger": True, "metric": False, "mapping": "u=round(65535*d/(d+6))"}
        return Image.fromarray(encoded), info

    @staticmethod
    def response(grid, info, width):
        width = min(width, info["sourceWidth"])
        height = max(1, round(width * info["sourceHeight"] / info["sourceWidth"]))
        resized = grid.resize((width, height), Image.Resampling.BILINEAR)
        data = np.asarray(resized, dtype="<u2").tobytes()
        return {**info, "width": width, "height": height, "depth": base64.b64encode(data).decode("ascii")}

    def estimate(self, image, grid_width=GRID_WIDTH):
        grid, info = self.predict_grid(image)
        return self.response(grid, info, grid_width)


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, body):
        payload = json.dumps(body, separators=(",", ":")).encode()
        self.send_response(status)
        if self.headers.get("Origin") in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        try:
            self.wfile.write(payload)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def local_request(self):
        port = self.server.server_port
        if self.headers.get("Host", "").lower() in {f"127.0.0.1:{port}", f"localhost:{port}"} and (
                self.headers.get("Origin") is None or self.headers["Origin"] in ORIGINS):
            return True
        self.reply(403, {"error": "local browser origin required"})
        return False

    def do_OPTIONS(self):
        if self.local_request():
            self.reply(200 if urlsplit(self.path).path in ("/health", "/depth", "/example", "/jobs", "/timeline") or self.path.startswith("/jobs/") else 404, {})

    def do_GET(self):
        if not self.local_request():
            return
        if route_jobs(self, "GET"):
            return
        if self.path != "/health":
            self.reply(404, {"error": "unknown path"})
            return
        self.reply(200, {"ready": True, "model": MODEL, "profile": PROFILE,
                         "device": self.server.estimator.device, "gridWidth": GRID_WIDTH, "jobs": True})

    def do_POST(self):
        if not self.local_request():
            return
        if urlsplit(self.path).path == "/timeline":
            video_timeline(self, self.server.jobs.root, MAX_UPLOAD)
            return
        if route_jobs(self, "POST"):
            return
        request = urlsplit(self.path)
        if request.path != "/depth":
            self.reply(404, {"error": "unknown path"})
            return
        try:
            width = int(parse_qs(request.query).get("width", [GRID_WIDTH])[0])
            if not 1 <= width <= 518:
                raise ValueError
        except ValueError:
            self.reply(400, {"error": "width must be an integer from 1 to 518"})
            return
        if self.headers.get_content_type() != "image/jpeg":
            self.reply(415, {"error": "expected image/jpeg"})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if not 0 < size <= MAX_BYTES:
            self.reply(413 if size > MAX_BYTES else 400, {"error": "invalid JPEG length"})
            return
        estimator = self.server.estimator
        if not estimator.lock.acquire(blocking=False):
            self.reply(429, {"error": "inference busy"})
            return
        try:
            self.connection.settimeout(30)
            with Image.open(io.BytesIO(self.rfile.read(size))) as source:
                if (source.format != "JPEG" or source.width * source.height > 12_000_000 or
                        not .125 <= source.width / source.height <= 8):
                    self.reply(400, {"error": "invalid JPEG format or dimensions"})
                    return
                image = source.convert("RGB")
            self.reply(200, estimator.estimate(image, width))
        except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
            self.reply(400, {"error": "invalid JPEG"})
        except Exception:
            import traceback
            traceback.print_exc()
            self.reply(500, {"error": "depth inference failed"})
        finally:
            estimator.lock.release()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-dir", type=Path,
                        default=Path("D:/CodexData/HealthVerse/runtime-models/depth-anything-v2-small"))
    parser.add_argument("--port", type=int, default=18769)
    parser.add_argument("--jobs-dir", type=Path, default=Path("D:/CodexData/HealthVerse/depth-jobs"))
    parser.add_argument("--example-video", type=Path)
    args = parser.parse_args()
    estimator = Estimator(args.model_dir)
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.estimator = estimator
        server.jobs = DenseJobs(args.jobs_dir, estimator, PROFILE)
        if args.example_video:
            server.jobs.ensure_example(args.example_video)
        print(f"{MODEL} ready on 127.0.0.1:{args.port} ({estimator.device})", flush=True)
        server.serve_forever()