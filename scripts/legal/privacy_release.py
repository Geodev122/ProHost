#!/usr/bin/env python3
"""Everything the Privacy Policy needs around its two pages (public/privacy.html in English, public/privacy-ar.html in Arabic).

The pages carry {{...}} marks where the two dates go: the day the text is published, and the day it starts to apply to
existing users. The new Section 13 gives notice when a change is made (owner, 1 Jan 2027), but the policy of November 2026 still
promises at least 14 days, and this change falls under it unless the owner decides otherwise.

  python3 scripts/legal/privacy_release.py app-file
      rebuilds docs/legal/privacy-for-the-app.html: both languages in one file with full addresses. The app's own "Privacy Policy"
      shows the file an admin uploads in Admin console > Security > Legal documents, so this one has to be uploaded there the
      same day (LegalContent.kt is not what people see for this document).
  python3 scripts/legal/privacy_release.py dates 2027-01-04 2027-01-18
      writes both dates in every place (refuses fewer than 14 days, see above), then the consent version, LegalContent.kt and the app file.
  python3 scripts/legal/privacy_release.py ready
      exits 1 while a mark is left. site-deploy.yml runs it, so an undated policy can't go online.
"""
import re
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EN, AR = ROOT / "public/privacy.html", ROOT / "public/privacy-ar.html"
APP_FILE = ROOT / "docs/legal/privacy-for-the-app.html"
KT = ROOT / "shared/src/commonMain/kotlin/com/example/legal/LegalContent.kt"
CONSENT = ROOT / "functions/src/roles/registrationDraft.ts"
MARK = re.compile(r"\{\{[A-Z_]+\}\}")
MONTHS_EN = ("January February March April May June July August September October November December").split()
MONTHS_AR = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني",
             "كانون الأول"]


def wrap_of(path):
    html = path.read_text(encoding="utf-8")
    start = html.index('<div class="wrap">')
    return html, html[start:html.index("</body>")].rstrip()


def app_file():
    en_html, en = wrap_of(EN)
    _, ar = wrap_of(AR)
    style = re.search(r"<style>.*?</style>", en_html, re.S).group(0)
    # in this file the other language is further down the same page
    en = en.replace('href="/privacy-ar"', 'href="#arabic"')
    ar = ar.replace('href="/privacy"', 'href="#english"')
    both = f'<div id="english">\n{en}\n</div>\n<div id="arabic" lang="ar" dir="rtl">\n{ar}\n</div>'
    both = re.sub(r'href="/(?!/)', 'href="https://pro-host.tech/', both)
    rtl = ("<style>#arabic ul { margin: 0.5rem 1.5rem 0.9rem 0; } #arabic .callout { border-left: 1px solid var(--border); "
           "border-right: 3px solid var(--navy); } #arabic h1, #arabic h2, #arabic h3 { letter-spacing: 0; }</style>")
    APP_FILE.write_text(
        "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>Privacy Policy - ProHost</title>\n"
        f"{style}\n{rtl}\n</head>\n<body>\n{both}\n</body>\n</html>\n", encoding="utf-8")
    print("wrote", APP_FILE.relative_to(ROOT))


def dates(published, effective):
    if effective < published + timedelta(days=14):
        sys.exit(f"{effective} is fewer than 14 days after {published}: the policy published today promises at least 14")
    en = lambda d: f"{d.day} {MONTHS_EN[d.month - 1]} {d.year}"
    ar = lambda d: f"{d.day} {MONTHS_AR[d.month - 1]} {d.year}"
    values = {"{{PUBLISHED_DATE}}": en(published), "{{EFFECTIVE_DATE}}": en(effective),
              "{{PUBLISHED_DATE_AR}}": ar(published), "{{EFFECTIVE_DATE_AR}}": ar(effective)}
    for page in (EN, AR):
        html = page.read_text(encoding="utf-8")
        if not MARK.search(html):
            sys.exit(f"{page.name} has no marks left: its dates are already written")
        for mark, text in values.items():
            html = html.replace(mark, text)
        page.write_text(html, encoding="utf-8")
    version = f"{MONTHS_EN[published.month - 1]} {published.day}, {published.year}"
    for path, name in ((KT, "EFFECTIVE_DATE"), (CONSENT, "CURRENT_CONSENT_VERSION")):
        text, n = re.subn(rf'({name} = ")[^"]*(")', rf"\g<1>{version}\g<2>", path.read_text(encoding="utf-8"), count=1)
        if n != 1:
            sys.exit(f"{name} not found in {path.name}")
        path.write_text(text, encoding="utf-8")
    subprocess.run([sys.executable, str(ROOT / "scripts/legal/sync_legal_content.py")], check=True)
    app_file()
    print(f"published {en(published)}, existing users from {en(effective)}, consent version {version}")


def ready():
    left = [p.name for p in (EN, AR) if MARK.search(p.read_text(encoding="utf-8"))]
    if left:
        sys.exit("No dates yet in " + ", ".join(left) + ": run scripts/legal/privacy_release.py dates <published> <effective>")
    print("the privacy pages carry their dates")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["app-file"]:
        app_file()
    elif len(args) == 3 and args[0] == "dates":
        dates(date.fromisoformat(args[1]), date.fromisoformat(args[2]))
    elif args == ["ready"]:
        ready()
    else:
        sys.exit(__doc__)
