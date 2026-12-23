"""Fetch only the pinned GGUF files, or verify a transferred local model pack."""
import argparse
import hashlib
import os
import shutil
import tempfile
import urllib.request
from pathlib import Path

BASE = "https://huggingface.co/ggml-org/Qwen3.5-0.8B-GGUF/resolve/1c0b5292de5ccd62235595d1557c0d70d46c3d9d/"
ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / ".models" / "director"
FILES = {
    "Qwen3.5-0.8B-Q8_0.gguf": (833590240, "49738991d8d1441056f9048043a518bf61ff8c83bb51eed9b621358f7797da30"),
    "mmproj-Qwen3.5-0.8B-Q8_0.gguf": (115923616, "6c956be1be0cedf25f0c0452c0ec3d084608a5207ffca064f28ced88ace4d84d"),
}


def check(file, size, expected):
    if file.stat().st_size != size:
        raise ValueError(f"Unexpected size: {file.name}")
    with file.open("rb") as src:
        digest = hashlib.file_digest(src, "sha256").hexdigest()
    if digest != expected:
        raise ValueError(f"Digest mismatch: {file.name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true", help="Never download")
    parser.add_argument("--text-only", action="store_true")
    args = parser.parse_args()
    DEST.mkdir(exist_ok=True, parents=True)
    for name, (size, expected) in FILES.items():
        if args.text_only and name.startswith("mmproj"):
            continue
        file = DEST / name
        if not file.exists() and not args.verify:
            if shutil.disk_usage(DEST).free < size + 1024**3:
                raise OSError("Leave at least 1 GiB free for rendering.")
            print("Downloading", name, flush=True)
            with tempfile.TemporaryDirectory(dir=DEST) as tmp:
                part = Path(tmp) / name
                with urllib.request.urlopen(BASE + name, timeout=90) as res, part.open("xb") as dst:
                    while chunk := res.read(1024 * 1024):
                        if dst.tell() + len(chunk) > size:
                            raise ValueError("Size limit exceeded")
                        dst.write(chunk)
                check(part, size, expected)
                os.replace(part, file)
        else:
            check(file, size, expected)
        print("Verified", name, flush=True)


if __name__ == "__main__":
    main()
