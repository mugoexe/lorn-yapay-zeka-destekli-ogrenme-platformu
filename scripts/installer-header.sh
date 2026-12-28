#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ "$(uname -sm)" == "Linux x86_64" ]] || { echo "Linux x86_64 gerekli"; exit 1; }
command -v zstd >/dev/null || { echo "zstd gerekli"; exit 1; }
base="${XDG_DATA_HOME:-$HOME/.local/share}/LORN-app"
mkdir -p "$base/releases"
exec 9>"$base/install.lock"
flock -n 9 || { echo "Kurulum zaten çalışıyor."; exit 1; }
staging="$(mktemp -d "$base/.stage.XXXXXXXX")"
trap 'rm -rf -- "$staging"' EXIT
line="$(awk '/^__LORN_ARCHIVE__$/ {print NR+1; exit}' "$0")"
tail -n +"$line" "$0" | tar --zstd -xf - -C "$staging"
(cd "$staging"; sha256sum --quiet --check SHA256SUMS)
app="$staging/app"
"$app/bin/node" "$app/desktop/preflight.cjs"
data="${LORN_USER_DATA_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/LORN}"
if [[ -s "$data/lorn-v3.db" ]]; then
  "$app/bin/node" "$app/desktop/snapshots.cjs" upgrade "$data" "$data/lorn-v3.db"
fi
release="$base/releases/$(date +%Y%m%d%H%M%S)-${staging##*.}"
mv "$app" "$release"
if [[ -L "$base/current" ]]; then
 ln -s "$(readlink "$base/current")" "$staging/previous"
 mv -Tf "$staging/previous" "$base/previous"
fi
ln -s "$release" "$staging/current"
mv -Tf "$staging/current" "$base/current"
if ! "$release/bin/node" "$release/scripts/install-desktop.mjs" --packaged; then
 if [[ -L "$base/previous" ]]; then ln -s "$(readlink "$base/previous")" "$staging/revert"; mv -Tf "$staging/revert" "$base/current"; fi
 exit 1
fi
echo "Kurulum tamamlandı. Açık LORN pencerelerini kapattıktan sonra uygulamayı yeniden başlatın."
exit 0
__LORN_ARCHIVE__
