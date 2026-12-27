#!/usr/bin/env bash
# Test branch only (never merged): builds once, runs the rehearsal, commits its text and pictures to this branch, then waits a little for a
# corrected test on the branch and runs again, so a fix does not need a whole new build.
set -uo pipefail
cd "$(dirname "$0")/../../ios"
# Apple's iOS 26.5 simulator ignores the pretend store in command-line tests and asks for a real account (developer.apple.com/forums/thread/826971).
SIM=$(xcrun simctl list devices available -j | python3 -c '
import json,re,sys
d=json.load(sys.stdin)["devices"]; best=None
for rt,devs in d.items():
    m=re.search(r"iOS-(\d+)-(\d+)",rt)
    if not m: continue
    v=(int(m[1]),int(m[2])); ph=[x for x in devs if x["name"].startswith("iPhone")]
    print(rt,len(ph),file=sys.stderr)
    if ph and v<=(26,2) and (best is None or v>best[0]): best=(v,ph[0]["udid"],ph[0]["name"])
print("chosen",best,file=sys.stderr)
print(best[1] if best else "")' 2> /tmp/sims.txt)
[ -n "$SIM" ] || SIM=$(../scripts/ios/pick_simulator.sh)
A="-project ProHost.xcodeproj -scheme ProHost -destination id=$SIM -derivedDataPath build/dd"
SIGN="CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= PROVISIONING_PROFILE_SPECIFIER="
limit() { local s=$1; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }
# The pretend store's own signing key, made here for this run and never committed: the stand-in server signs its yes or no with it.
export TEST_RUNNER_REHEARSAL_KID=5A7E1C22
export TEST_RUNNER_REHEARSAL_KEY=$(openssl ecparam -name prime256v1 -genkey -noout 2>/dev/null | openssl pkcs8 -topk8 -nocrypt -outform DER | base64 | tr -d '\n')
withkey() { python3 - <<'PY'
import json,os
p="Rehearsal/Rehearsal.storekit"; d=json.load(open(p))
d["subscriptionOffersKeyPair"]={"id":os.environ["TEST_RUNNER_REHEARSAL_KID"],"privateKey":os.environ["TEST_RUNNER_REHEARSAL_KEY"]}
json.dump(d,open(p,"w"),indent=2)
PY
}
publish() {
  git checkout -q -- Rehearsal/Rehearsal.storekit
  local d="Rehearsal/out/round$1"; rm -rf "$d"; mkdir -p "$d"; cp -R "$OUT"/. "$d"/
  for f in "$d"/build.log "$d"/unit.log "$d"/ui.log; do [ -f "$f" ] && { grep -E "REHEARSAL|Test Case|Test case|error:|^e: |BUILD|TEST |Assert|failed|crash|Timeout|timed out" "$f" | cut -c1-400 | tail -150 > "$f.txt"; tail -n 25 "$f" | cut -c1-400 >> "$f.txt"; rm "$f"; }; done
  for p in "$d"/*.png; do [ -f "$p" ] && sips -Z 1300 -s format jpeg -s formatOptions 70 "$p" --out "${p%.png}.jpg" >/dev/null && rm "$p"; done
  git add -f "$d"; git commit -qm "Rehearsal output, round $1 [skip ci]"; git pull -q --rebase origin "$GITHUB_REF_NAME"; git push -q origin "HEAD:$GITHUB_REF_NAME"
}
git config user.name "github-actions[bot]"; git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
for round in $(seq "${START:-1}" $((${START:-1} + 5))); do
  OUT="$RUNNER_TEMP/out$round"; mkdir -p "$OUT"; HEAD_WAS=$(git rev-parse HEAD); date -u
  withkey; NESTED=2 xcodegen generate >/dev/null; cp /tmp/sims.txt "$OUT/sims.txt"
  if xcodebuild build-for-testing $A $SIGN > "$OUT/build.log" 2>&1; then
    echo "round $round built"; date -u
    xcrun simctl boot "$SIM" 2>/dev/null; xcrun simctl bootstatus "$SIM" -b >/dev/null
    [ -f Rehearsal/skip-unit ] || limit 420 xcodebuild test-without-building $A -test-timeouts-enabled YES -maximum-test-execution-time-allowance 60 -only-testing:ProHostTests/RehearsalStoreTests > "$OUT/unit.log" 2>&1
    TEST_RUNNER_REHEARSAL_DIR="$OUT" limit 1100 xcodebuild test-without-building $A -test-timeouts-enabled YES -maximum-test-execution-time-allowance 300 -only-testing:ProHostUITests/RehearsalPurchaseTests > "$OUT/ui.log" 2>&1
  else echo "round $round did not build"; fi
  xcrun simctl listapps "$SIM" >/dev/null 2>&1
  date -u; publish "$round"
  LAST=$(git rev-parse HEAD); go=0
  for _ in $(seq 1 40); do
    sleep 20; git fetch -q origin "$GITHUB_REF_NAME"
    [ "$(git rev-parse FETCH_HEAD)" != "$LAST" ] && { git merge -q --ff-only FETCH_HEAD && go=1; break; }
  done
  [ $go = 1 ] && [ ! -f Rehearsal/stop ] || { echo "no new test: done"; break; }
done
