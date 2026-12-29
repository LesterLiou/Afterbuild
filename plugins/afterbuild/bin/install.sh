#!/usr/bin/env bash
# Install this directory as a local marketplace. Keep other marketplaces intact.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd -P)
if ! command -v codex >/dev/null && [[ -x /usr/lib/chatgpt/resources/codex ]]; then
    export PATH="/usr/lib/chatgpt/resources:$PATH"
fi
command -v codex >/dev/null || { echo 'Install Codex CLI with plugin support first.' >&2; exit 1; }
codex plugin marketplace add "$root" --json
codex plugin add afterbuild@afterbuild-local --json
codex plugin list --marketplace afterbuild-local --json
