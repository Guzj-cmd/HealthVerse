"""Local, in-memory Grounding DINO inference for HealthVerse camera stills."""
from collections import deque
import time
import argparse
import io
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

os.environ.setdefault("MKL_THREADING_LAYER", "SEQUENTIAL")
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

import torch
from PIL import Image, UnidentifiedImageError
from transformers import GroundingDinoForObjectDetection, GroundingDinoProcessor

MODEL = "IDEA-Research/grounding-dino-tiny"
PROFILE = "healthverse-room-v3"
MAX_BYTES = 6 * 1024 * 1024
ORIGINS = {"http://localhost:8080", "http://127.0.0.1:8080"}
# Common task and room objects share one visual backbone pass.
CLASSES = (
    ("screen", "monitor", "显示屏"), ("laptop", "laptop", "笔记本电脑"),
    ("keyboard", "keyboard", "键盘"), ("mouse", "computer mouse", "鼠标"),
    ("speaker", "standalone stereo speakers", "音箱"), ("computer_tower", "desktop computer tower", "电脑主机"),
    ("table", "desk", "桌面"), ("chair", "chair", "座椅"), ("couch", "sofa", "沙发"),
    ("bed", "bed", "床"), ("mirror", "mirror", "镜子"), ("window", "window", "窗户"),
    ("curtain", "curtain", "窗帘"), ("fan", "pedestal fan with blades", "风扇"),
    ("air_conditioner", "window air conditioning unit", "空调"), ("cabinet", "cabinet", "柜子"),
    ("bin", "trash can", "垃圾桶"), ("cup", "cup", "水杯"), ("bottle", "bottle", "水瓶"),
    ("cup", "travel mug", "随行杯"), ("bottle", "thermos flask", "保温瓶"),
    ("book", "book", "书本"), ("phone", "smartphone", "手机"), ("plant", "potted plant", "绿植"),
    ("clock", "clock", "时钟"), ("bag", "backpack", "背包"), ("remote", "remote control", "遥控器"),
)
CHAIR_PARTS = (("armrest", "padded armrest", "扶手"), ("armchair", "armchair", "扶手椅"),
               ("arm", "human forearm", "前臂"))

def edges(item):
    b = item["box"]
    return b["x"], b["y"], b["x"] + b["width"], b["y"] + b["height"]

def attach_chair_parts(items, parts):
    chairs = [d for d in items if d["type"] == "chair"]
    for chair in chairs:
        c = edges(chair)
        if not any(p["type"] == "armchair" and p["score"] >= .42 and iou(c, edges(p)) > .42 for p in parts):
            continue
        for part in sorted(parts, key=lambda p: -p["score"]):
            if part["type"] != "armrest" or part["score"] < .30:
                continue
            x,y,r,b = edges(part)
            if not (c[0] <= (x+r)/2 <= c[2] and c[1] <= (y+b)/2 <= c[3]):
                continue
            if (r-x)*(b-y) > .72*(c[2]-c[0])*(c[3]-c[1]):
                continue
            chair["armrest"] = {"box":part["box"], "score":part["score"]}
            break


def iou(a, b):
    x = max(0, min(a[2], b[2]) - max(a[0], b[0]))
    y = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    union = (a[2]-a[0])*(a[3]-a[1]) + (b[2]-b[0])*(b[3]-b[1]) - x*y
    return x*y/union if union else 0


class InferenceQueue:
    """A bounded FIFO prevents an active live stream taking every free archive slot."""
    def __init__(self, limit=4):
        self.condition = threading.Condition()
        self.waiting = deque()
        self.active = False
        self.limit = limit

    def acquire(self, archival, timeout=90):
        with self.condition:
            if not self.active and not self.waiting:
                self.active = True
                return True
            if not archival or len(self.waiting) >= self.limit:
                return False
            ticket = object()
            self.waiting.append(ticket)
            until = time.monotonic() + timeout
            try:
                while self.active or self.waiting[0] is not ticket:
                    remaining = until - time.monotonic()
                    if remaining <= 0:
                        return False
                    self.condition.wait(remaining)
                self.active = True
                return True
            finally:
                self.waiting.remove(ticket)
                self.condition.notify_all()

    def release(self):
        with self.condition:
            self.active = False
            self.condition.notify_all()


class Detector:
    def __init__(self, path):
        torch.set_num_threads(min(6, max(1, (os.cpu_count() or 4)//2)))
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.processor = GroundingDinoProcessor.from_pretrained(path, local_files_only=True)
        self.model = GroundingDinoForObjectDetection.from_pretrained(path, local_files_only=True).eval().to(self.device)
        self.prompt,self.token_ids = self.vocabulary(CLASSES)
        self.part_prompt,self.part_ids = self.vocabulary(CHAIR_PARTS)
        self.lock = InferenceQueue()

    def vocabulary(self, classes):
        prompt = ""
        spans = []
        for _, phrase, _ in classes:
            left = len(prompt)
            prompt += phrase + ". "
            spans.append((left, left+len(phrase)))
        prompt = prompt.strip()
        tokenized = self.processor.tokenizer(prompt, return_offsets_mapping=True)
        ids = [[i for i, (start, end) in enumerate(tokenized.offset_mapping)
                           if start < right and end > left] for left, right in spans]
        if not all(ids):
            raise RuntimeError("Grounding model tokenization does not match the class vocabulary")
        return prompt,ids

    @torch.inference_mode()
    def detect(self, image):
        items = self.match(image, self.prompt, self.token_ids, CLASSES)
        if any(d["type"] == "chair" for d in items):
            attach_chair_parts(items,self.match(image,self.part_prompt,self.part_ids,CHAIR_PARTS))
        # Small objects partly hidden by a hand can look like another category
        # at room scale. Keep surrounding hand and counter context in the crop.
        uncertain = [d for d in items if d["type"] in {"phone", "remote", "bin"}
                     and d["score"] < .66 and .004 < d["box"]["width"]*d["box"]["height"] < .16]
        for item in sorted(uncertain, key=lambda d: -d["score"])[:2]:
            self.refine_handheld(image, item)
        return items

    def refine_handheld(self, image, item):
        width,height = image.size
        x,y,r,b = edges(item)
        cx,cy = (x+r)*width/2,(y+b)*height/2
        side = max((r-x)*width*3, (b-y)*height*2.15)
        left,top = max(0,round(cx-side/2)),max(0,round(cy-side*.58))
        right,bottom = min(width,round(cx+side/2)),min(height,round(cy+side*.5))
        if right-left < 32 or bottom-top < 32:
            return
        crop = image.crop((left,top,right,bottom))
        choices = []
        for other in self.match(crop,self.prompt,self.token_ids,CLASSES):
            if other["type"] not in {"phone","remote","bin","cup","bottle","book","mouse"}:
                continue
            x0,y0,x1,y1 = edges(other)
            source = ((left+x0*(right-left))/width,(top+y0*(bottom-top))/height,
                      (left+x1*(right-left))/width,(top+y1*(bottom-top))/height)
            overlap = iou((x,y,r,b),source)
            if overlap > .43:
                choices.append((other["score"]*overlap, other))
        if not choices:
            return
        best = max(choices,key=lambda pair:pair[0])[1]
        if best["type"] != item["type"] and best["score"] >= max(.42,.92*item["score"]):
            previous = {k:item[k] for k in ("type","label","score")}
            item.update({k:best[k] for k in ("type","label","score")})
            item["alternatives"] = [previous]
            item["needsReview"] = True
            item["refinement"] = "context-crop"

    @torch.inference_mode()
    def match(self, image, prompt, ids, classes):
        inputs = self.processor(images=image, text=prompt, return_tensors="pt").to(self.device)
        output = self.model(**inputs)
        logits = output.logits[0].sigmoid()
        # Grounding DINO returns per-token scores. Restrict each query to the
        # actual noun phrase so punctuation never becomes an object label.
        phrase_scores = torch.stack([logits[:, cols].amax(dim=1) for cols in ids], dim=1)
        ranked_scores, ranked_labels = phrase_scores.topk(2, dim=1)
        candidates = []
        for scores, labels, rect in zip(ranked_scores.tolist(), ranked_labels.tolist(), output.pred_boxes[0].tolist()):
            score, second_score = scores
            label, second_label = labels
            if score < .25:
                continue
            cx, cy, w, h = rect
            box = (max(0, cx-w/2), max(0, cy-h/2), min(1, cx+w/2), min(1, cy+h/2))
            if box[2] <= box[0] or box[3] <= box[1]:
                continue
            candidates.append((score, label, box, second_score, second_label))
        accepted, detections = {}, []
        for score, label, box, next_score, next_label in sorted(candidates, key=lambda item: -item[0]):
            # Prompt synonyms share one physical class and one NMS group.
            category = accepted.setdefault(classes[label][0], [])
            if any(iou(box, previous) > .58 for previous in category):
                continue
            category.append(box)
            x, y, r, b = box
            kind, _, name = classes[label]
            alternatives = []
            if classes[next_label][0] != kind and next_score >= .18 and score-next_score <= .10:
                alternatives.append({"type":classes[next_label][0], "label":classes[next_label][2],
                                     "score":next_score})
            detections.append({"type":kind, "label":name, "score":score,
                               "needsReview":score < .45 or bool(alternatives), "alternatives":alternatives,
                               "box":{"x":x, "y":y, "width":r-x, "height":b-y}})
        return detections


class Handler(BaseHTTPRequestHandler):
    def reply(self, code, body):
        payload = json.dumps(body, ensure_ascii=False, allow_nan=False).encode("utf-8")
        self.send_response(code)
        origin = self.headers.get("Origin")
        if origin in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json;charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        try:
            self.wfile.write(payload)
        except (ConnectionResetError, BrokenPipeError):
            pass

    def permitted(self):
        port = self.server.server_port
        if (self.headers.get("Host", "").lower() not in {f"localhost:{port}", f"127.0.0.1:{port}"} or
                self.headers.get("Origin") not in (None, *ORIGINS)):
            self.reply(403, {"error":"local browser origin required"})
            return False
        return True

    def do_OPTIONS(self):
        if self.permitted():
            self.reply(200 if self.path in ("/health","/detect") else 404, {})

    def do_GET(self):
        if not self.permitted():
            return
        if self.path != "/health":
            self.reply(404, {"error":"unknown path"})
            return
        self.reply(200, {"ready":True, "model":MODEL, "profile":PROFILE, "device":self.server.detector.device,
                         "classes":list(dict.fromkeys(kind for kind, _, _ in CLASSES))})

    def do_POST(self):
        if not self.permitted():
            return
        if self.path != "/detect":
            self.reply(404, {"error":"unknown path"})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if not 0 < size <= MAX_BYTES:
            self.reply(413 if size > MAX_BYTES else 400, {"error":"invalid JPEG length"})
            return
        if self.headers.get_content_type() != "image/jpeg":
            self.reply(415, {"error":"expected image/jpeg"})
            return
        detector = self.server.detector
        if not detector.lock.acquire(self.headers.get_param("purpose") == "archive"):
            self.reply(429, {"error":"inference busy"})
            return
        try:
            with Image.open(io.BytesIO(self.rfile.read(size))) as source:
                if source.format != "JPEG" or source.width * source.height > 12_000_000:
                    self.reply(400, {"error":"invalid JPEG dimensions or format"})
                    return
                image = source.convert("RGB")
            detections = detector.detect(image)
            self.reply(200, {"model":MODEL, "profile":PROFILE, "image":{"width":image.width,"height":image.height},
                             "detections":detections})
        except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
            self.reply(400, {"error":"invalid image"})
        except Exception:
            import traceback
            traceback.print_exc()
            self.reply(500, {"error":"model inference failed"})
        finally:
            detector.lock.release()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-dir", type=Path, default=Path("D:/CodexData/HealthVerse/runtime-models/grounding-dino-tiny"))
    parser.add_argument("--port", type=int, default=18768)
    args = parser.parse_args()
    detector = Detector(args.model_dir)
    with ThreadingHTTPServer(("127.0.0.1", args.port), Handler) as server:
        server.detector = detector
        print(f"{MODEL} ready on 127.0.0.1:{args.port} ({detector.device})", flush=True)
        server.serve_forever()
