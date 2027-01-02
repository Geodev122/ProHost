#!/usr/bin/env python3
"""The Android app fails on purpose on a phone emulator, as test7Records does on iPhone: a wrong password, a refused accept, a crash in the
app's code and one outside it. What arrived is read by tests/iphone/check.js (PLATFORM=android). Local test server and made-up accounts only.
  python3 tests/android/records.py <folder for the pictures and results>      (emulator running, app installed)"""
import re, subprocess, sys, time
import xml.etree.ElementTree as ET
from pathlib import Path

APP = "app.geonajjar.prohost"
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
STRINGS = {s.get("name"): re.sub(r"\\(.)", r"\1", "".join(s.itertext()))
           for s in ET.parse(Path(__file__).parents[2] / "app/src/main/res/values/strings.xml").getroot().iter("string")}


def adb(*args, timeout=60):
    try:
        return subprocess.run(["adb", *args], capture_output=True, timeout=timeout).stdout
    except subprocess.TimeoutExpired:
        return b""


def sh(line): return adb("shell", line).decode(errors="replace")


def say(ok, what):
    line = f"{'OK  ' if ok else 'FAIL'} en: {what}"
    print(line, flush=True)
    with open(OUT / "results.txt", "a") as f: f.write(line + "\n")


def shot(name): (OUT / f"{name}.png").write_bytes(adb("exec-out", "screencap", "-p"))


def nodes():
    for _ in range(4):
        sh("rm -f /sdcard/w.xml; uiautomator dump /sdcard/w.xml")
        raw = adb("exec-out", "cat", "/sdcard/w.xml").decode(errors="replace")
        if "<hierarchy" in raw:
            return list(ET.fromstring(raw[raw.index("<"):]).iter("node"))
        time.sleep(2)
    return []


def middle(node):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
    return (x1 + x2) // 2, (y1 + y2) // 2


def says(node, text, exact=True):
    for t in (node.get("text") or "", node.get("content-desc") or ""):
        if t.lower() == text.lower() or (not exact and text.lower() in t.lower()): return True
    return False


def wait(text, seconds=40, exact=True):
    """The last thing on the page that says it, or None. Says "not now" to the system's and the app's own first questions on the way."""
    end = time.time() + seconds
    while True:
        page = nodes()
        hits = [n for n in page if says(n, text, exact)]
        if hits: return hits[-1]
        for q in (STRINGS["permission_dont_allow"], "Don’t allow", STRINGS["not_now"], "Wait"):
            no = [n for n in page if says(n, q)]
            if no: sh("input tap %d %d" % middle(no[-1])); break
        if time.time() > end: return None
        time.sleep(1)


def tap(text, seconds=40):
    n = wait(text, seconds) or wait(text, 2, exact=False)
    if n is None: say(False, f"no {text} to press"); shot("fail_" + re.sub(r"\W", "", text)); return False
    sh("input tap %d %d" % middle(n)); time.sleep(2)
    return True


def field(value):
    end = time.time() + 30
    while time.time() < end:
        if "mInputShown=true" in sh("dumpsys input_method"): sh("input keyevent KEYCODE_BACK"); time.sleep(1)  # the keyboard can cover the field
        boxes = [n for n in nodes() if n.get("class") == "android.widget.EditText"]
        if boxes:
            sh("input tap %d %d" % middle(boxes[0])); time.sleep(2)
            sh("input keyevent KEYCODE_MOVE_END; input keyevent " + " ".join(["67"] * 30))
            sh(f"input text '{value}'"); time.sleep(1)
            return
        time.sleep(1)
    say(False, "no field to write in"); shot("fail_field")


def start():
    sh(f"am start -W -n {APP}/com.example.MainActivity"); time.sleep(8)


def running(): return sh(f"pidof {APP}").strip()


def to_password():
    tap(STRINGS["auth_have_account"]); tap(STRINGS["continue_with_email"])
    field("host-en@phone.test"); tap(STRINGS["continue_"])


def ended(seconds):
    first, end = running(), time.time() + seconds
    while time.time() < end:
        if running() != first: return True
        time.sleep(0.5)
    return False


sh(f"pm grant {APP} android.permission.POST_NOTIFICATIONS")
start(); shot("01_start")
to_password()
field("wrong-1a"); tap(STRINGS["sign_in"]); time.sleep(6)
say(wait(STRINGS["password"], 20, exact=False) is not None, "a wrong password stays on the sign-in page"); shot("80_wrong_password")
field("phone-test-1a"); tap(STRINGS["sign_in"])
say(wait(STRINGS["open_menu"], 90) is not None or wait("Open", 2, exact=False) is not None, "signed in as host-en"); shot("02_signed_in")
sh("am start -a android.intent.action.VIEW -d prohost://owner_hub"); time.sleep(6)
tap(STRINGS["open_menu"]) or tap(STRINGS["open_side_navigation_drawer"], 3)
tap(STRINGS["renting_requests"]); time.sleep(4); shot("03_requests")
say(wait("Rima Guest", 30, exact=False) is not None, "the request is there")
tap("Rima Guest"); tap(STRINGS["accept"]); shot("81_accept"); tap(STRINGS["accept"]); time.sleep(10); shot("81_refused")
say(running() != "", "a refused accept doesn't stop the app")

sh(f"am force-stop {APP}; setprop debug.prohost.crash 1")
sh(f"am start -n {APP}/com.example.MainActivity"); time.sleep(2)
say(ended(40), "the app ended by itself (its own code)")
sh(f"am force-stop {APP}; setprop debug.prohost.crash 0"); start()
say(running() != "", "and opens again")
sh(f"run-as {APP} kill -SEGV {running()}")
say(ended(20), "the app ended by itself (outside it)"); time.sleep(5)
start()
say(running() != "", "and opens again")
time.sleep(100)  # sent a minute after the last of it
shot("82_after")
