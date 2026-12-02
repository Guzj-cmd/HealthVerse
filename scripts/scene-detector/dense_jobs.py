"""Persistent local depth grids indexed by decoded presentation order and video PTS."""
import hashlib
import json
import os
import re
import shutil
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import av
from PIL import Image
from dense_flow import write_flow, sample_flow


JOB_ID = r"[0-9a-f]{32}"
MAX_UPLOAD = 4 * 1024 ** 3
ACTIVE = {"queued", "running"}


def atomic_json(path, value):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value, separators=(",", ":"), allow_nan=False), encoding="utf-8")
    os.replace(tmp, path)


class DenseJobs:
    def __init__(self, root, estimator, profile):
        self.root = root.resolve()
        self.root.mkdir(parents=True, exist_ok=True)
        self.estimator = estimator
        self.profile = profile
        self.pool = ThreadPoolExecutor(max_workers=2, thread_name_prefix="video-depth")
        self.lock = threading.RLock()
        self.records = {}
        self.cancel = {}
        self.futures = {}
        self.example_id = None
        for folder in self.root.iterdir():
            if not folder.is_dir() or not re.fullmatch(JOB_ID, folder.name):
                continue
            meta = folder / "meta.json"
            (folder / "input.upload").unlink(missing_ok=True)
            if not meta.is_file():
                shutil.rmtree(folder)
                continue
            data = json.loads(meta.read_text(encoding="utf-8"))
            if data["status"] in ACTIVE:
                data.update(status="failed", error="Service restarted before the last frame")
                atomic_json(meta, data)
            self.records[folder.name] = data
            if data.get("example"):
                self.example_id = folder.name

    def create(self, stream, size, *, example=False):
        if not 0 < size <= MAX_UPLOAD:
            raise ValueError("video must be between 1 byte and 4 GiB")
        if shutil.disk_usage(self.root).free < size + 64 * 1024 ** 2:
            raise OSError("insufficient disk space")
        identifier = uuid.uuid4().hex
        folder = self.root / identifier
        folder.mkdir()
        upload = folder / "input.upload"
        try:
            with upload.open("wb") as dest:
                remaining = size
                while remaining:
                    block = stream.read(min(1024 ** 2, remaining))
                    if not block:
                        raise ValueError("incomplete video upload")
                    dest.write(block)
                    remaining -= len(block)
            entry = {"id": identifier, "profile": self.profile, "status": "queued", "frames": 0,
                     "totalFrames": None, "sourceWidth": None, "sourceHeight": None,
                     "timestamps": [], "pts": [], "timeBases": [], "example": example,
                     "createdAt": time.time(), "missingPts": 0}
            with self.lock:
                atomic_json(folder / "meta.json", entry)
                self.records[identifier] = entry
                self.cancel[identifier] = threading.Event()
                if example:
                    self.example_id = identifier
                self.futures[identifier] = self.pool.submit(self._run, identifier, entry, self.cancel[identifier])
            return identifier
        except Exception:
            if folder.is_dir():
                shutil.rmtree(folder)
            raise

    def ensure_example(self, path):
        if not path.is_file():
            return
        with path.open("rb") as video:
            digest = hashlib.file_digest(video, "sha256").hexdigest()
        existing = self.records.get(self.example_id)
        if (existing and existing.get("sha256") == digest and existing["status"] == "complete" and
                existing.get("profile") == self.profile):
            return
        with path.open("rb") as video:
            identifier = self.create(video, path.stat().st_size, example=True)
        with self.lock:
            self.records[identifier]["sha256"] = digest
            atomic_json(self.root / identifier / "meta.json", self.records[identifier])

    def status(self, identifier):
        with self.lock:
            item = self.records.get(identifier)
            if item is None:
                return None
            return {**item, "timestamps": list(item["timestamps"]), "pts": list(item["pts"]),
                    "timeBases": list(item["timeBases"])}

    def _run(self, identifier, record, stop):
        folder = self.root / identifier
        upload = folder / "input.upload"
        previous = None
        try:
            if stop.is_set():
                return
            with av.open(str(upload)) as video:
                stream = next(iter(video.streams.video), None)
                if stream is None:
                    raise ValueError("no video stream")
                with self.lock:
                    record.update(status="running", totalFrames=stream.frames or None,
                                  timeBase=str(stream.time_base), startedAt=time.time())
                    atomic_json(folder / "meta.json", record)
                step = float(1 / stream.average_rate) if stream.average_rate else 0.
                origin = None
                last_time = 0.
                for i, frame in enumerate(video.decode(stream)):
                    if stop.is_set():
                        return
                    base = frame.time_base or stream.time_base
                    if frame.pts is None:
                        t = last_time + step if i else 0.
                    else:
                        current = float(frame.pts * base)
                        if origin is None:
                            origin = current - (last_time + step if i else 0.)
                        t = current - origin
                    last_time = t
                    if frame.width * frame.height > 12_000_000:
                        raise ValueError("input exceeds 12 megapixels per video frame")
                    image = frame.to_image().convert("RGB")
                    if frame.rotation:
                        image = image.rotate(frame.rotation, expand=True)
                    with self.estimator.lock:
                        if stop.is_set():
                            return
                        grid, info = self.estimator.predict_grid(image)
                    grid.save(folder / f"{i}.png", format="PNG", compress_level=1)
                    if previous is not None and previous.size == image.size:
                        write_flow(previous, image, folder / f"flow-{i}.npz")
                    previous = image
                    atomic_json(folder / f"{i}.json", dict(info, t=t, index=i, pts=frame.pts, timeBase=str(base)))
                    with self.lock:
                        record["timestamps"].append(t)
                        record["pts"].append(frame.pts)
                        record["timeBases"].append(str(base))
                        record["missingPts"] += int(frame.pts is None)
                        record.update(frames=i+1, sourceWidth=image.width, sourceHeight=image.height,
                                      modelWidth=info["modelWidth"], modelHeight=info["modelHeight"],
                                      depthWidth=grid.width, depthHeight=grid.height)
                        if i % 12 == 0:
                            atomic_json(folder / "meta.json", record)
                if not record["frames"]:
                    raise ValueError("no decodable video frames")
            upload.unlink(missing_ok=True)
            with self.lock:
                record.update(status="complete", totalFrames=record["frames"], finishedAt=time.time())
                atomic_json(folder / "meta.json", record)
        except Exception as error:
            if not stop.is_set():
                with self.lock:
                    record.update(status="failed", error=str(error)[:400], finishedAt=time.time())
                    atomic_json(folder / "meta.json", record)
                import traceback
                traceback.print_exc()
        finally:
            upload.unlink(missing_ok=True)
            with self.lock:
                self.cancel.pop(identifier, None)
                self.futures.pop(identifier, None)
                if stop.is_set() and folder.exists():
                    shutil.rmtree(folder)

    def delete(self, identifier):
        with self.lock:
            record = self.records.get(identifier)
            if not record:
                return 404
            if record.get("example"):
                return 403
            self.records.pop(identifier)
            stop = self.cancel.get(identifier)
            if stop is not None:
                stop.set()
                future = self.futures.get(identifier)
                if future is not None and future.cancel():
                    self.futures.pop(identifier)
                    self.cancel.pop(identifier)
                    shutil.rmtree(self.root / identifier)
                    return 200
                return 202
            shutil.rmtree(self.root / identifier)
            return 200

    def frame(self, identifier, n, width):
        with self.lock:
            record = self.records.get(identifier)
            if record is None or n >= record["frames"]:
                return None
            folder = self.root / identifier
            info = json.loads((folder / f"{n}.json").read_text(encoding="utf8"))
            with Image.open(folder / f"{n}.png") as grid:
                return self.estimator.response(grid, info, width or info["sourceWidth"])

    def flow(self, identifier, n, x, y):
        with self.lock:
            record = self.records.get(identifier)
            if record is None or n <= 0 or n >= record["frames"]:
                return None
            path = self.root / identifier / f"flow-{n}.npz"
            if not path.is_file():
                return None
            return sample_flow(path, x, y)

    def track(self, identifier, start, x, y):
        record = self.status(identifier)
        if record is None or start >= record["frames"]:
            return None
        folder = self.root / identifier
        points = []
        reason = "end"
        u, v = float(x), float(y)
        for i in range(start, min(start + 25, record["frames"])):
            # Release the lock between frames so tracking never reserves the
            # complete video job or prevents cancellation on another tab.
            with self.lock:
                if identifier not in self.records:
                    return None
                if i != start:
                    path = folder / f"flow-{i}.npz"
                    if not path.is_file():
                        reason = "discontinuity"
                        break
                    flow = sample_flow(path, round(u), round(v))
                    if not flow["consistent"]:
                        reason = ",".join(flow["reasons"])
                        break
                    u += flow["dx"]
                    v += flow["dy"]
                info = json.loads((folder / f"{i}.json").read_text(encoding="utf8"))
                w,h = info["sourceWidth"],info["sourceHeight"]
                if not (0 <= u <= w-1 and 0 <= v <= h-1):
                    if i == start:
                        raise ValueError("Pixel outside source frame")
                    reason = "outside"
                    break
                with Image.open(folder / f"{i}.png") as grid:
                    ix = min(grid.width-1, int((u+.5)*grid.width/w))
                    iy = min(grid.height-1, int((v+.5)*grid.height/h))
                    depth = grid.getpixel((ix,iy)) / 65535
                points.append({"i":i,"t":info["t"],"x":u,"y":v,"depth":depth,"w":w,"h":h})
        if len(points) == 25:
            reason = "window"
        return {"points":points,"stop":reason}


def route_jobs(handler, method):
    url = urlsplit(handler.path)
    parts = url.path.strip("/").split("/")
    if parts[0] not in ("example", "jobs"):
        return False
    jobs = handler.server.jobs
    try:
        if method == "GET" and parts == ["example"]:
            record = jobs.status(jobs.example_id)
            handler.reply(200 if record else 404, record or {"error": "no example"})
        elif method == "POST" and parts == ["jobs"]:
            size = int(handler.headers.get("Content-Length", "0"))
            content_type = handler.headers.get_content_type()
            if not (content_type.startswith("video/") or content_type in ("application/octet-stream", "application/mp4")):
                handler.reply(415, {"error": "send a video as the request body"})
            elif not 0 < size <= MAX_UPLOAD:
                handler.reply(413 if size > MAX_UPLOAD else 400, {"error": "invalid video length"})
            else:
                handler.connection.settimeout(90)
                identifier = jobs.create(handler.rfile, size)
                handler.reply(202, jobs.status(identifier))
        elif len(parts) >= 2 and parts[0] == "jobs" and re.fullmatch(JOB_ID, parts[1]):
            identifier = parts[1]
            if method == "GET" and len(parts) == 2:
                record = jobs.status(identifier)
                handler.reply(200 if record else 404, record or {"error": "unknown job"})
            elif method == "POST" and parts[2:] == ["delete"]:
                code = jobs.delete(identifier)
                handler.reply(code, {"status": "deleting" if code == 202 else "deleted"} if code < 300 else
                                     {"error": "read-only example" if code == 403 else "unknown job"})
            elif method == "GET" and len(parts) == 4 and parts[2] in ("frames", "flow", "track") and parts[3].isdigit():
                query = parse_qs(url.query)
                n = int(parts[3])
                if parts[2] == "frames":
                    width = int(query["width"][0]) if "width" in query else None
                    if width is not None and width < 1:
                        raise ValueError("width must be positive")
                    data = jobs.frame(identifier, n, width)
                elif parts[2] == "track":
                    data = jobs.track(identifier,n,int(query["x"][0]),int(query["y"][0]))
                else:
                    data = jobs.flow(identifier, n, int(query["x"][0]), int(query["y"][0]))
                handler.reply(200 if data is not None else 404, data if data is not None else {"error": "frame unavailable"})
            else:
                handler.reply(404, {"error": "unknown job operation"})
        else:
            handler.reply(404, {"error": "unknown job path"})
    except (ValueError, KeyError, OverflowError) as error:
        handler.reply(400, {"error": str(error)[:240]})
    except OSError as error:
        handler.reply(500, {"error": str(error)[:240]})
    return True
