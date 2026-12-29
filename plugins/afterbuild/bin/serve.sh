#!/usr/bin/env bash
set -eu
root=$(cd "$(dirname "$0")/.." && pwd -P)
runtime=$(type -P node || true)
for candidate in "$runtime" "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node" /usr/lib/chatgpt/resources/node; do
    if [[ -f "$candidate" && -x "$candidate" ]]; then
        exec "$candidate" "$root/server.mjs"
    fi
done
echo 'Afterbuild needs Node.js 24. Put node on PATH.' >&2
exit 127
