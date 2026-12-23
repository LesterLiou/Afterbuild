"""Create an offline, OS-independent Qwen pack without any recordings or runtime."""
import hashlib
from pathlib import Path
import runpy
import shutil
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent.parent
model = runpy.run_path(str(ROOT / "scripts" / "install-director.py"))
folder = ROOT / "dist"
folder.mkdir(exist_ok=True)
target = folder / "Afterbuild-Mini-Qwen3.5-0.8B-Q8.zip"
if target.exists():
    raise FileExistsError(f"Existing pack kept at {target}")
if shutil.disk_usage(folder).free < 2 * 1024**3:
    raise OSError("Leave at least 1 GiB free after packing")
with tempfile.TemporaryDirectory(dir=folder) as temp:
    output = Path(temp) / target.name
    with zipfile.ZipFile(output, "x", compression=zipfile.ZIP_STORED) as archive:
        for name, (size, digest) in model["FILES"].items():
            file = model["DEST"] / name
            model["check"](file, size, digest)
            archive.write(file, ".models/director/" + name)
        for name in ["third-party/QWEN-LICENSE", "third-party/README.md", "MODEL-PACK.md"]:
            archive.write(ROOT / name, name)
    with zipfile.ZipFile(output) as archive:
        for name, (_, expected) in model["FILES"].items():
            with archive.open(".models/director/" + name) as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
                    raise ValueError(f"Bad packed weights: {name}")
        if archive.testzip() is not None:
            raise ValueError("Damaged package")
    output.rename(target)
print(target)
