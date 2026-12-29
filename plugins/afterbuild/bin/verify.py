"""Read-only smoke test of the MCP server installed by Codex, with Studio running."""
import json
import os
from pathlib import Path
import shutil
import subprocess

codex = shutil.which("codex") or "/usr/lib/chatgpt/resources/codex"
config = json.loads(subprocess.check_output([codex, "mcp", "get", "afterbuild", "--json"]))
transport = config["transport"]
plugin = Path(transport["env"]["PLUGIN_ROOT"])
if (not config["enabled"] or transport["command"] != "bash"
        or transport["args"] != [str(plugin / "bin/serve.sh")]):
    raise SystemExit("Unexpected server registration. Check codex mcp get afterbuild.")
for file in ["server.mjs", "bin/serve.sh", "plugin.json"]:
    if (plugin / file).read_bytes() != (Path(__file__).resolve().parents[1] / file).read_bytes():
        raise SystemExit("Install this version of the plugin before testing.")
proc = subprocess.Popen(["bash", *transport["args"]], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                        cwd=plugin, env={**os.environ, **transport["env"]}, text=True)
req_id = 0


def rpc(method, params, notify=False):
    global req_id
    req_id += 1
    message = {"jsonrpc": "2.0", "method": method, "params": params}
    if not notify:
        message["id"] = req_id
    print(json.dumps(message), file=proc.stdin, flush=True)
    if not notify:
        answer = json.loads(proc.stdout.readline())
        if answer.get("id") != req_id or "result" not in answer:
            raise SystemExit("MCP returned an invalid response.")
        return answer["result"]


def call(name, **args):
    result = rpc("tools/call", {"name": name, "arguments": args})
    if result.get("isError"):
        raise SystemExit(result["content"][0]["text"])
    return result["structuredContent"]


try:
    init = rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                              "clientInfo": {"name": "local-check", "version": "1.0"}})
    rpc("notifications/initialized", {}, notify=True)
    names = {t["name"] for t in rpc("tools/list", {})["tools"]}
    if names != {"list_films", "storyboard", "open_shot", "edit_shot", "render_status"}:
        raise SystemExit("Unexpected tool list.")
    print(init["serverInfo"], sorted(names))
    films = call("list_films")["films"]
    layered = [f for f in films if f.get("custom")]
    for film in layered or films[:1]:
        first = call("storyboard", filmId=film["filmId"], shot=1)["shots"][0]
        url = call("open_shot", filmId=film["filmId"], shot=1)["url"]
        if first["url"] != url or (film.get("custom") and not first.get("layers")):
            raise SystemExit("Check Studio version and layer metadata.")
    print(f"Read {len(films)} local cuts, including {len(layered)} with editable layers.")
finally:
    proc.stdin.close()
    proc.wait(timeout=10)
