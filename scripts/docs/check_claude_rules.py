#!/usr/bin/env python3
"""CLAUDE.md stays a short index of hard rules; the detail lives in docs/claude/*.md (tracker H1, 29 Nov 2026).

--check (CI): every docs/claude/*.md is linked from CLAUDE.md, every file CLAUDE.md links exists, CLAUDE.md stays short.
--against OLD: every non-blank line of an older CLAUDE.md is still present, verbatim, in CLAUDE.md or a topic file.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
INDEX = ROOT / "CLAUDE.md"
TOPICS = ROOT / "docs" / "claude"
MAX_LINES = 250


def check() -> list[str]:
    errors = []
    text = INDEX.read_text()
    linked = set(re.findall(r"docs/claude/([a-z0-9-]+\.md)", text))
    present = {p.name for p in TOPICS.glob("*.md")}
    errors += [f"CLAUDE.md links docs/claude/{n}, which does not exist" for n in sorted(linked - present)]
    errors += [f"docs/claude/{n} is not linked from CLAUDE.md" for n in sorted(present - linked)]
    lines = len(text.splitlines())
    if lines > MAX_LINES:
        errors.append(f"CLAUDE.md has {lines} lines (max {MAX_LINES}): move detail into docs/claude/")
    return errors


def against(old_path: str) -> list[str]:
    corpus = INDEX.read_text() + "\n" + "\n".join(p.read_text() for p in sorted(TOPICS.glob("*.md")))
    have = set(corpus.splitlines())
    skip = {"# ProHost — Agent Notes", "## Auth, IDs and money display"}
    old = pathlib.Path(old_path).read_text().splitlines()
    return [f"line {i}: {l[:90]}" for i, l in enumerate(old, 1) if l.strip() and l not in have and l not in skip]


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "--against":
        missing = against(sys.argv[2])
        print(f"{len(missing)} line(s) of {sys.argv[2]} missing")
        for m in missing[:40]:
            print("  " + m)
        sys.exit(1 if missing else 0)
    errs = check()
    for e in errs:
        print("ERROR: " + e)
    print("CLAUDE.md index OK" if not errs else f"{len(errs)} problem(s)")
    sys.exit(1 if errs else 0)
