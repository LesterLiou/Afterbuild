"""Install a pinned, platform-specific llama.cpp server under .models only."""
import argparse
import hashlib
import platform
from pathlib import Path
import shutil
import tarfile
import tempfile
import urllib.request
import zipfile

BUILD = "b13642"
ROOT = Path(__file__).resolve().parent.parent / ".models" / "director"
HASH = {
    "macos-arm64": "cd5db71ee7df422755713c3d94a3efd8d4bc4c4f58b8ec16f9dc8df11273ebcc",
    "ubuntu-arm64": "35a941c03ea8a9b1736fbb3bb6cc669c6f9da52897044ad142b559c432313a5a",
    "ubuntu-x64": "2facaca94bc20f10f734bfdc1d27b031cb1f9b1f7d07b996392d109edcd4e36a",
    "ubuntu-vulkan-x64": "67486149d89cde5212721e86f3fb8fa10a6f9355162f908f5e93db69fb76d1bc",
    "win-cpu-arm64": "df64853a7ca1f841040d35cbdc4699dadca43a4903bcc8e32f7ccec9131aafb3",
    "win-cpu-x64": "fc193cab4a3bc2b927936e15d541736d66e7b29946ce5e64304bf9ea42aaafb6",
    "win-vulkan-x64": "bc28e0f0d391e16449a807cea6ff3ab49b036aaab85c621f5e629d81a30db3b8",
}


def install(vulkan):
    system = platform.system()
    arch = {"amd64": "x64", "x86_64": "x64", "aarch64": "arm64"}.get(platform.machine().lower(), platform.machine().lower())
    kind = {"Windows": "win", "Linux": "ubuntu", "Darwin": "macos"}.get(system)
    mode = "-vulkan" if vulkan else "-cpu" if system == "Windows" else ""
    target = f"{kind}{mode}-{arch}"
    if target not in HASH:
        raise SystemExit("Unsupported build. Supply AFTERBUILD_LLAMA or use template mode.")
    name = f"llama-{BUILD}-bin-{target}" + (".zip" if system == "Windows" else ".tar.gz")
    url = f"https://github.com/ggml-org/llama.cpp/releases/download/{BUILD}/{name}"
    dest = ROOT / BUILD
    if dest.exists():
        raise SystemExit(f"Keeping existing {dest}. Set AFTERBUILD_LLAMA for a different runtime.")
    ROOT.mkdir(exist_ok=True, parents=True)
    if shutil.disk_usage(ROOT).free < 1200 * 1024**2:
        raise SystemExit("Insufficient free disk.")
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        folder = Path(tmp)
        archive = folder / name
        print("Downloading", name, flush=True)
        with urllib.request.urlopen(url, timeout=90) as response, archive.open("xb") as out:
            shutil.copyfileobj(response, out)
        with archive.open("rb") as src:
            if hashlib.file_digest(src, "sha256").hexdigest() != HASH[target]:
                raise ValueError("Digest mismatch")
        unpacked = folder / "unpacked"
        if system == "Windows":
            with zipfile.ZipFile(archive) as package:
                package.extractall(unpacked)
        else:
            with tarfile.open(archive) as package:
                package.extractall(unpacked, filter="data")
        server, = unpacked.rglob("llama-server.exe" if system == "Windows" else "llama-server")
        server.parent.rename(dest)
        print("Installed", dest / server.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vulkan", action="store_true", help="Linux/Windows x64 with Vulkan")
    install(parser.parse_args().vulkan)
