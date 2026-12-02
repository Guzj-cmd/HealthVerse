"""Audit a native HealthVerse archive with the RTMPose-m 256x192 SimCC ONNX.
Install av, opencv-python, numpy and onnxruntime. The model is from
https://github.com/open-mmlab/mmpose/tree/main/projects/rtmpose . Coordinates
are normalized source pixels. Scores are detector scores, not ground truth.
"""
import argparse
import json
from pathlib import Path

import av
import cv2
import numpy as np
import onnxruntime as ort


def audit(video, archive, model):
    frames = json.loads(archive.read_text(encoding='utf-8-sig'))
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(str(model), options, providers=['CPUExecutionProvider'])
    mean = np.float32([123.675, 116.28, 103.53])
    std = np.float32([58.395, 57.12, 57.375])
    rows = []
    with av.open(str(video)) as source:
        for index, frame in enumerate(source.decode(video=0)):
            if index >= len(frames) or abs(frame.time - frames[index]['t']) >= .0001:
                raise ValueError(f'Original and archive timestamps differ at frame {index}')
            box = frames[index].get('personBox')
            row = {'i': index, 't': frame.time}
            rows.append(row)
            if not box:
                continue
            rgb = frame.to_ndarray(format='rgb24')
            height, width = rgb.shape[:2]
            cx = (box['x'] + box['width'] / 2) * width
            cy = (box['y'] + box['height'] / 2) * height
            crop_height = 1.25 * max(box['height'] * height, box['width'] * width * 256 / 192)
            if crop_height <= 0:
                continue
            scale = 256 / crop_height
            x0, y0 = 96 - cx * scale, 128 - cy * scale
            affine = np.float32([[scale, 0, x0], [0, scale, y0]])
            crop = cv2.warpAffine(rgb, affine, (192, 256))
            tensor = ((crop.astype(np.float32) - mean) / std).transpose(2, 0, 1)[None]
            x, y = session.run(None, {session.get_inputs()[0].name: tensor})
            px = (x[0].argmax(-1) / 2 - x0) / (scale * width)
            py = (y[0].argmax(-1) / 2 - y0) / (scale * height)
            score = np.minimum(x[0].max(-1), y[0].max(-1))
            row['joints'] = np.round(np.stack((px, py, score), axis=1), 5).tolist()
    if len(rows) != len(frames):
        raise ValueError('The archive contains more frames than the original video')
    return rows


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    for name in ('video', 'archive', 'model', 'output'):
        cli.add_argument(name, type=Path)
    args = cli.parse_args()
    rows = audit(args.video, args.archive, args.model)
    args.output.write_text(json.dumps(rows, separators=(',', ':')), encoding='utf-8')
