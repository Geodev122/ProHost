#!/usr/bin/env bash
# Prints the id of the first available iPhone simulator (newest runtime first), creating nothing.
# `pick_simulator.sh ipad` prints the first available iPad instead (iPad support, 19 Dec 2026).
set -euo pipefail
KIND="${1:-iphone}"
xcrun simctl list devices available -j | KIND="$KIND" python3 -c '
import json,os,sys
prefix = "iPad" if os.environ["KIND"] == "ipad" else "iPhone"
d=json.load(sys.stdin)["devices"]
for rt,devs in sorted(d.items(), reverse=True):
    if "iOS" not in rt: continue
    for x in devs:
        if x["name"].startswith(prefix) and x.get("isAvailable",True):
            print(x["udid"]); sys.exit(0)
sys.exit("no " + prefix + " simulator available")
'
