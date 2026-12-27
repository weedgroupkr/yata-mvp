"""Prepare the approved Korean driving test clips for the static Next.js output.

The originals stay with KoROAD. Source hashes pin each question to the inspected
attachment, including the file for 986 whose download name says 998.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
EDITION = "20261130"
PROFILE = "mobile-v1"
OUT = ROOT / "public" / "bank" / EDITION / PROFILE
CACHE = ROOT / ".next" / "cache" / "license-bank" / EDITION / PROFILE
ATTACHMENTS = json.loads((HERE / "videos.json").read_text(encoding="utf-8"))
SOURCES = json.loads((HERE / "movie-source.json").read_text(encoding="utf-8"))
# Pinned imageio-ffmpeg Linux release for the Vercel build machine only.
WHEEL = ("https://files.pythonhosted.org/packages/5d/14/3b70aad546d18016d41ab45f41046ea0ab857a9b353fdf12f3f07a7a6f15/"
         "imageio_ffmpeg-0.8.2-py3-none-manylinux_2_28_x86_64.whl")
WHEEL_HASH = "4749aa8d7c46c0c194373e97d0dba0b8cee66cd1c4fcea84a91ac37d46f79dc1"


def digest(file):
    h = hashlib.sha256()
    with file.open("rb") as data:
        for chunk in iter(lambda: data.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def fetch(url, dest, size, checksum):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=55) as response, dest.open("wb") as out:
                if response.status != 200:
                    raise OSError("Unexpected attachment response")
                for chunk in iter(lambda: response.read(1024 * 1024), b""):
                    if out.tell() + len(chunk) > size:
                        raise ValueError("Source exceeds verified length")
                    out.write(chunk)
            if dest.stat().st_size != size or digest(dest) != checksum:
                raise ValueError("Source differs from reviewed file")
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def linux_encoder(tmp):
    wheel = CACHE / (WHEEL_HASH + ".whl")
    if not wheel.is_file() or digest(wheel) != WHEEL_HASH:
        fetch(WHEEL, wheel, 67998765, WHEEL_HASH)
    exe = tmp / "ffmpeg"
    with zipfile.ZipFile(wheel) as archive:
        binary, = [n for n in archive.namelist() if n.startswith("imageio_ffmpeg/binaries/ffmpeg-linux")]
        with archive.open(binary) as src, exe.open("wb") as out:
            shutil.copyfileobj(src, out)
    exe.chmod(0o700)
    return exe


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
    parser.add_argument("--ffmpeg", type=Path, help="Use a local FFmpeg 7+ executable")
    parser.add_argument("--originals", type=Path, help="Read locally downloaded numbered attachments")
    args = parser.parse_args()
    if set(ATTACHMENTS) != set(SOURCES) or set(SOURCES) != {str(i) for i in range(966, 1001)}:
        raise ValueError("Expected 35 numbered driving test clips")
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    pending = []
    for number, expected in SOURCES.items():
        cached = CACHE / (expected["sha256"] + ".mp4")
        stamp = cached.with_suffix(".sha256")
        dest = OUT / (number + ".mp4")
        if cached.is_file() and stamp.is_file() and digest(cached) == stamp.read_text():
            shutil.copyfile(cached, dest)
        else:
            pending.append((number, expected, cached, stamp, dest))
    print("Mobile video cache hits:", len(SOURCES)-len(pending), "/", len(SOURCES), flush=True)
    if not pending:
        return
    with tempfile.TemporaryDirectory() as temp:
        tmp = Path(temp)
        exe = args.ffmpeg or linux_encoder(tmp)

        def prepare(job):
            number, expected, cached, stamp, dest = job
            entry = ATTACHMENTS[number]
            name = number + "." + entry["format"].lower()
            if args.originals:
                source = args.originals / name
                if digest(source) != expected["sha256"]:
                    raise ValueError("Unverified local attachment " + number)
            else:
                source = tmp / name
                url = ("https://www.koroad.or.kr/file/FileDown.do?atchFileId="
                       + entry["file"] + "&fileSn=" + str(entry["part"]))
                fetch(url, source, expected["bytes"], expected["sha256"])
            encode(exe, source, dest, expected)
            if not args.originals:
                source.unlink()
            shutil.copyfile(dest, cached)
            stamp.write_text(digest(dest))
            print("Verified", number, expected["frames"], "frames", flush=True)

        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(prepare, pending))


if __name__ == "__main__":
    main()
