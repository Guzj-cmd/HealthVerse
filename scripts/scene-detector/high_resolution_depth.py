"""Refine every visible region of large frames using overlapping native crops."""
import cv2
import numpy as np

TILE = 490
OVERLAP = 98


def starts(length):
    if length <= TILE:
        return [0]
    return list(dict.fromkeys([*range(0, length-TILE, TILE-OVERLAP), length-TILE]))


def taper(length, low, high):
    weights = np.ones(length, np.float32)
    n = min(OVERLAP, length//2)
    if n:
        ramp = np.sin((np.arange(n, dtype=np.float32)+.5)/n * np.pi/2)**2
        if low:
            weights[:n] = ramp
        if high:
            weights[-n:] = ramp[::-1]
    return weights


def align(local, base):
    # Relative-depth predictions on two crops may have different scale and shift.
    # Fit the low-frequency surfaces so fine boundaries remain in the native tile.
    small = (max(2, local.shape[1]//8), max(2, local.shape[0]//8))
    x = cv2.resize(local, small, interpolation=cv2.INTER_AREA).ravel()
    y = cv2.resize(base, small, interpolation=cv2.INTER_AREA).ravel()
    slope = 1.0
    offset = float(np.median(y-x))
    keep = np.ones(len(x), dtype=bool)
    for _ in range(2):
        a, b = x[keep], y[keep]
        if len(a)<8 or a.std()<1e-4 or b.std()<1e-4:
            return base
        slope = float(np.clip(((a-a.mean())*(b-b.mean())).mean()/a.var(), .12, 8.))
        offset = float(np.median(b-slope*a))
        residual = np.abs(y-slope*x-offset)
        keep = residual <= np.quantile(residual, .85)
    return np.maximum(0., local*slope+offset)


def refine_depth(image, base_prediction, infer_tile):
    w, h = image.size
    coarse = cv2.resize(np.asarray(base_prediction,dtype=np.float32), (w,h), interpolation=cv2.INTER_LINEAR)
    # Only tile if projection to the model lattice reduces the input resolution.
    if w <= base_prediction.shape[1] and h <= base_prediction.shape[0]:
        return coarse, 0
    estimate = np.zeros((h,w), np.float32)
    weights = np.zeros_like(estimate)
    count = 0
    for y in starts(h):
        for x in starts(w):
            right, bottom = min(w,x+TILE), min(h,y+TILE)
            crop = image.crop((x,y,right,bottom))
            prediction = np.asarray(infer_tile(crop),dtype=np.float32)
            local = cv2.resize(prediction, crop.size, interpolation=cv2.INTER_LINEAR)
            base = coarse[y:bottom, x:right]
            fitted = align(local,base)
            # Keep the full-frame layout, correcting the tile's broad bias.
            diff = fitted-base
            corrected = fitted-cv2.GaussianBlur(diff,(0,0),max(2,min(crop.size)/12))
            weight = np.outer(taper(bottom-y,y>0,bottom<h),taper(right-x,x>0,right<w))
            estimate[y:bottom,x:right] += weight*corrected
            weights[y:bottom,x:right] += weight
            count += 1
    return np.maximum(0.,estimate/weights), count
