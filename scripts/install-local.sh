#!/usr/bin/env bash
# Link this checkout without replacing a different installation.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd -P)
bin="$HOME/.local/bin"
skills="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$bin" "$skills"
link_afterbuild() {
    local source=$1 destination=$2
    if [[ -L "$destination" && "$(readlink -f "$destination")" == "$source" ]]; then
        return
    fi
    if [[ -e "$destination" || -L "$destination" ]]; then
        printf 'Kept existing installation at %s\n' "$destination" >&2
        return 1
    fi
    ln -sT "$source" "$destination"
}
test -x "$root/scripts/afterbuild.mjs" || chmod +x "$root/scripts/afterbuild.mjs"
link_afterbuild "$root/scripts/afterbuild.mjs" "$bin/afterbuild"
link_afterbuild "$root/skills/afterbuild" "$skills/afterbuild"
"$bin/afterbuild" --version
