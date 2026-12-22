"""Explicit, one-time downloads. Rendering never fetches models."""
import json
import os
from pathlib import Path
from urllib.request import urlopen
from shutil import copyfileobj

dest = Path(os.getenv("AFTERBUILD_MODELS", Path(__file__).resolve().parents[1] / ".models"))
dest.mkdir(exist_ok=True, parents=True)
base = "https://huggingface.co/rhasspy/piper-voices/resolve/main/"
for language, name in [("zh_CN", "chaowen"), ("en_US", "kathleen")]:
    prefix = f"{language[:2]}/{language}/{name}/medium/"
    model = f"{language}-{name}-medium"
    for ext in (".card", ".onnx.json", ".onnx"):
        file = dest / (model + ext)
        url = base + prefix + ("MODEL_CARD" if ext == ".card" else file.name)
        if not file.is_file() or not file.stat().st_size:
            tmp = file.with_suffix(file.suffix + ".part")
            with urlopen(url, timeout=100) as source, tmp.open("wb") as out:
                copyfileobj(source, out)
            if ext == ".onnx.json":
                json.loads(tmp.read_text())
            if ext == ".onnx" and tmp.stat().st_size < 50000000:
                raise ValueError("Incomplete model download")
            tmp.replace(file)
        print(file, file.stat().st_size, flush=True)
