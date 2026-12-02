"""Dense adjacent-frame optical flow in native pixel coordinates (previous -> current)."""
import os
from pathlib import Path
import cv2
import numpy as np

FLOW_SCALE = 16
cv2.setNumThreads(2)


def write_flow(previous_image, current_image, path):
    a = np.asarray(previous_image.convert("L"))
    b = np.asarray(current_image.convert("L"))
    h, w = a.shape
    if b.shape != a.shape:
        raise ValueError("Video dimensions changed inside the motion pair")
    solver = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    if min(h, w) < 12:
        # A frame smaller than a solver patch has no measurable optical flow.
        forward = np.zeros((h, w, 2), np.float32)
        flags = np.full((h, w), 4, np.uint8)
    else:
        solver.setFinestScale(0)
        forward = solver.calc(a, b, None)
        backward = solver.calc(b, a, None)
        y, x = np.indices((h,w), dtype=np.float32)
        end_x = x + forward[:,:,0]
        end_y = y + forward[:,:,1]
        inverse = cv2.remap(backward, end_x, end_y, cv2.INTER_LINEAR)
        returned = np.linalg.norm(forward + inverse, axis=2)
        tolerance = .75 + .06 * np.linalg.norm(forward, axis=2)
        outside = (end_x < 0) | (end_x > w-1) | (end_y < 0) | (end_y > h-1)
        # Two mutually consistent zero vectors in a flat or occluded patch are
        # not sufficient evidence for correspondence.
        texture = cv2.cornerMinEigenVal(a, blockSize=5, ksize=3)
        warped = cv2.remap(b, end_x, end_y, cv2.INTER_LINEAR)
        residual = cv2.blur(np.abs(a.astype(np.float32)-warped), (3,3))
        flags = (outside.astype(np.uint8) |
                 ((returned > tolerance).astype(np.uint8) << 1) |
                 ((texture < .00008).astype(np.uint8) << 2) |
                 ((residual > 30).astype(np.uint8) << 3))
    quantized = np.clip(np.rint(forward * FLOW_SCALE), -32768, 32767).astype(np.int16)
    dest = Path(path)
    tmp = dest.with_suffix(".part")
    with tmp.open("wb") as out:
        np.savez_compressed(out, dxdy=quantized, flags=flags)
    os.replace(tmp, dest)


def sample_flow(path, x, y):
    with np.load(path, allow_pickle=False) as data:
        field, flags = data["dxdy"], data["flags"]
        h, w = flags.shape
        if not (0 <= x < w and 0 <= y < h):
            raise ValueError("Pixel outside the previous video frame")
        dx, dy = (float(v)/FLOW_SCALE for v in field[y,x])
        flag = int(flags[y,x])
    return {"x": x, "y": y, "dx": dx, "dy": dy, "targetX": x+dx, "targetY": y+dy,
            "consistent": flag == 0, "reasons": [name for bit, name in (
                (1,"outside"), (2,"forward_backward"), (4,"weak_texture"), (8,"appearance_change")) if flag & bit],
            "unit":"source pixels", "direction":"previous_to_current"}
