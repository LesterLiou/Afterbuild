#!/usr/bin/env bash
# Open the loopback editor for this login session. No boot-time service.
set -eu
root=$(cd "$(dirname "$0")/.." && pwd -P)
cd "$root"
url=http://127.0.0.1:4173
if ! curl -fsS "$url/films" >/dev/null 2>&1; then
  if command -v systemd-run >/dev/null && systemctl --user show-environment >/dev/null 2>&1; then
    if ! systemctl --user is-active --quiet afterbuild-studio; then
      systemd-run --user --collect --unit=afterbuild-studio --working-directory="$root" --setenv="PATH=$PATH" "$(command -v node)" "$root/scripts/afterbuild.mjs" studio
    fi
  else
    echo 'Keep the terminal open. Close with Ctrl+C.'
    exec node scripts/afterbuild.mjs studio
  fi
fi
for i in {1..40}; do
  if curl -fsS "$url/films" >/dev/null 2>&1; then
    echo "$url"
    if [[ "${1:-}" != "--no-browser" ]]; then xdg-open "$url"; fi
    exit 0
  fi
  sleep .15
done
echo 'Unable to open Studio. Try afterbuild studio --port 4174.' >&2
exit 1
