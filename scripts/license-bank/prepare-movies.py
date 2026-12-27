"""Create mobile review copies from the numbered KoROAD attachments.

Keep the original files outside the repository. Check the result before replacing
the versioned public clips and their hashes in movie-source.json.
"""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ATTACHMENTS = json.loads((HERE / "videos.json").read_text(encoding="utf-8"))
SOURCES = json.loads((HERE / "movie-source.json").read_text(encoding="utf-8"))


def digest(file):
    h = hashlib.sha256()
    with file.open("rb") as data:
        for chunk in iter(lambda: data.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def encode(exe, source, target, expected):
    # Capital V excludes attached JPEG cover frames in ten of the WMV files.
    proc = subprocess.run([
        str(exe), "-nostdin", "-hide_banner", "-v", "error", "-xerror", "-y",
        "-progress", "pipe:1", "-protocol_whitelist", "file", "-threads", "2", "-i", str(source),
        "-map", "0:V:0", "-map", "0:a:0" + ("" if expected["audio"] else "?"),
        "-map_metadata", "-1", "-map_chapters", "-1",
        "-vf", "scale=1280:720:flags=lanczos,setsar=1,format=yuv420p",
        "-c:v", "libx264", "-profile:v", "main", "-level:v", "3.1", "-threads", "3",
        "-preset", "veryfast", "-crf", "23", "-maxrate", "2400k", "-bufsize", "3600k",
        "-g", "60", "-fps_mode", "passthrough", "-c:a", "aac", "-b:a", "96k", "-ac", "2",
        "-movflags", "+faststart", str(target),
    ], stdout=subprocess.PIPE, check=True, text=True, timeout=150)
    frames = re.findall(r"^frame=(\d+)", proc.stdout, re.M)
    if not frames or int(frames[-1]) != expected["frames"]:
        raise ValueError("Unexpected frame count for " + source.name)
    with target.open("rb") as output:
        if b"moov" not in output.read(1024):
            raise ValueError("Missing fast start index")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ffmpeg", default="ffmpeg", help="FFmpeg 7+ executable")
    parser.add_argument("--originals", type=Path, required=True, help="Numbered original attachments")
    parser.add_argument("--out", type=Path, required=True, help="New directory for review copies")
    args = parser.parse_args()
    if set(ATTACHMENTS) != set(SOURCES) or set(SOURCES) != {str(i) for i in range(966, 1001)}:
        raise ValueError("Expected 35 numbered driving test clips")
    args.out.mkdir(parents=True, exist_ok=False)
    for number, expected in SOURCES.items():
        source = args.originals / (number + "." + ATTACHMENTS[number]["format"].lower())
        if source.stat().st_size != expected["bytes"] or digest(source) != expected["sha256"]:
            raise ValueError("Unverified attachment " + number)
        target = args.out / (number + ".mp4")
        encode(args.ffmpeg, source, target, expected)
        print(number, target.stat().st_size, digest(target), flush=True)


if __name__ == "__main__":
    main()
