"""Read presentation timestamps by decoding the uploaded video in presentation order."""
import tempfile
from pathlib import Path
import av


def video_timeline(request, root, limit):
    content_type = request.headers.get_content_type()
    if not (content_type.startswith("video/") or content_type in ("application/octet-stream","application/mp4")):
        request.reply(415, {"error":"expected video"})
        return
    try:
        size = int(request.headers.get("Content-Length", "0"))
        if not (0 < size <= limit):
            request.reply(413 if size > limit else 400, {"error":"invalid video length"})
            return
        request.connection.settimeout(90)
        with tempfile.SpooledTemporaryFile(max_size=4*1024**2, dir=Path(root)) as source:
            remaining = size
            while remaining:
                chunk = request.rfile.read(min(1024**2,remaining))
                if not chunk:
                    raise ValueError("incomplete video")
                source.write(chunk)
                remaining -= len(chunk)
            source.seek(0)
            with av.open(source, mode="r") as movie:
                stream = next(iter(movie.streams.video),None)
                if stream is None:
                    raise ValueError("no video stream")
                stamps = []
                origin = None
                fallback_count = 0
                period = float(1/stream.average_rate) if stream.average_rate else 0.
                for frame in movie.decode(stream):
                    if frame.pts is not None:
                        absolute = float(frame.pts*(frame.time_base or stream.time_base))
                        if origin is None:
                            origin = absolute-(stamps[-1]+period if stamps else 0.)
                        t = absolute-origin
                    else:
                        fallback_count += 1
                        t = stamps[-1]+period if stamps else 0.
                    stamps.append(t)
                    duration = float((frame.duration or 0)*(frame.time_base or stream.time_base)) or period
                if not stamps:
                    raise ValueError("no decoded frames")
            request.reply(200, {"frames":len(stamps),"timestamps":stamps,"duration":stamps[-1]+duration,
                                "missingPts":fallback_count})
    except (ValueError, OSError, av.FFmpegError) as error:
        request.reply(400, {"error":str(error)[:200]})
