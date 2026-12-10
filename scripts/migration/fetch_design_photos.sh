#!/usr/bin/env bash
# Downloads the photos the design-screenshot mock listings use (ui/preview/AppScreensPreview.kt) into app/build/design-photos,
# so the render JVM (which runs at a frozen date, where fresh TLS certificates are not yet valid) reads them from disk.
#
# DESIGN_PHOTOS_REF (e.g. golden-v1058p-photos) names the stored copy (refs/design-shots/<name>, written by the Design Screenshots
# workflow next to the golden it rendered): the renders then use the exact bytes the golden was made from. Unsplash re-encoded two
# of the three photos between 3 and 10 Dec 2026, which changed 25 renders with no app change; a stored copy cannot drift.
# A photo missing from the stored copy (or no DESIGN_PHOTOS_REF) is downloaded from Unsplash as before.
set -euo pipefail
cd "$(dirname "$0")/../.."
out=app/build/design-photos
mkdir -p "$out"
if [ -n "${DESIGN_PHOTOS_REF:-}" ]; then
  python3 scripts/migration/fetch_ref.py "$DESIGN_PHOTOS_REF" "$out" || echo "::warning title=design-photos::could not read refs/design-shots/${DESIGN_PHOTOS_REF}; downloading the photos from Unsplash"
fi
grep -o 'https://images\.unsplash\.com/[A-Za-z0-9_-]*' app/src/main/java/com/example/ui/preview/AppScreensPreview.kt | sort -u | while read -r url; do
  file="$out/${url##*/}.jpg"
  if [ ! -s "$file" ]; then
    [ -z "${DESIGN_PHOTOS_REF:-}" ] || echo "::warning title=design-photos::${url##*/} is not in ${DESIGN_PHOTOS_REF}; downloaded live (it may differ from the golden's copy)"
    curl -fsSL --retry 4 --retry-delay 2 -A "okhttp/4.12.0" -o "$file" "$url"
  fi
  echo "photo ${url##*/}: $(stat -c %s "$file") bytes"
done
