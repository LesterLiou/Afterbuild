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
launcher="$root/scripts/afterbuild"
test -x "$launcher" || chmod +x "$launcher"
# Only migrate the old direct CLI link if it belongs to this checkout.
if [[ -L "$bin/afterbuild" && "$(readlink -f "$bin/afterbuild")" == "$root/scripts/afterbuild.mjs" ]]; then
    "$launcher" --version >/dev/null
    ln -sfnT "$launcher" "$bin/afterbuild"
fi
link_afterbuild "$launcher" "$bin/afterbuild"
link_afterbuild "$root/skills/afterbuild" "$skills/afterbuild"
"$bin/afterbuild" --version
