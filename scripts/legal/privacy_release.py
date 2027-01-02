#!/usr/bin/env python3
"""The Privacy Policy (public/privacy.html in English, public/privacy-ar.html in Arabic) and the Terms (public/terms.html, public/terms-ar.html): their date and the app's copies.

The pages carry {{...}} marks where the date goes: the day the one update goes live. The texts apply to everyone from that day, and the
notice goes out the same day, with no 14 days before (owner, 1 and 2 Jan 2027).

  python3 scripts/legal/privacy_release.py app-file
      rebuilds docs/legal/privacy-for-the-app.html and docs/legal/terms-for-the-app.html, both languages in each file, with full
      addresses. The app opens the file at #arabic or #english, its own language; without either (older apps) it shows the English. The app shows the files an admin uploads in Admin console > Security > Legal documents, so these have to be uploaded
      there the same day (LegalContent.kt is only shown while nothing is uploaded).
  python3 scripts/legal/privacy_release.py date 2027-01-15
      writes the day in every place, then the consent version, LegalContent.kt and the app files.
  python3 scripts/legal/privacy_release.py ready
      exits 1 while a mark is left. site-deploy.yml runs it, so undated pages can't go online.
"""
import re
import subprocess
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EN, AR = ROOT / "public/privacy.html", ROOT / "public/privacy-ar.html"
TERMS, TERMS_AR = ROOT / "public/terms.html", ROOT / "public/terms-ar.html"
APP_FILE = ROOT / "docs/legal/privacy-for-the-app.html"
APP_TERMS = ROOT / "docs/legal/terms-for-the-app.html"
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


def write_app_file(path, title, style, body):
    body = re.sub(r'href="/(?!/)', 'href="https://pro-host.tech/', body)
    path.write_text(
        "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n"
        f"<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>{title} - ProHost</title>\n"
        f"{style}\n</head>\n<body>\n{body}\n</body>\n</html>\n", encoding="utf-8")
    print("wrote", path.relative_to(ROOT))


# One language at a time, without script (the app's page view has it off): English unless the address ends in #arabic.
BOTH_STYLE = ("<style>#arabic { display: none; } #arabic:target { display: block; } #arabic:target ~ #english { display: none; } "
              "#arabic ul { margin: 0.5rem 1.5rem 0.9rem 0; } #arabic .callout { border-left: 1px solid var(--border); "
              "border-right: 3px solid var(--navy); } #arabic .callout.warn { border-right-color: var(--accent); } "
              "#arabic h1, #arabic h2, #arabic h3 { letter-spacing: 0; }</style>")


def both_languages(out, title, en_page, ar_page):
    en_html, en = wrap_of(en_page)
    _, ar = wrap_of(ar_page)
    style = re.search(r"<style>.*?</style>", en_html, re.S).group(0)
    # in this file the other language is the same page at the other address
    en = en.replace(f'href="/{ar_page.stem}"', 'href="#arabic"')
    ar = ar.replace(f'href="/{en_page.stem}"', 'href="#english"').replace(' id="premium"', "")
    body = f'<div id="arabic" lang="ar" dir="rtl">\n{ar}\n</div>\n<div id="english">\n{en}\n</div>'
    write_app_file(out, title, f"{style}\n{BOTH_STYLE}", body)


def app_file():
    both_languages(APP_FILE, "Privacy Policy", EN, AR)
    both_languages(APP_TERMS, "Terms of Use", TERMS, TERMS_AR)


def set_date(published):
    en = lambda d: f"{d.day} {MONTHS_EN[d.month - 1]} {d.year}"
    ar = lambda d: f"{d.day} {MONTHS_AR[d.month - 1]} {d.year}"
    values = {"{{PUBLISHED_DATE}}": en(published), "{{PUBLISHED_DATE_AR}}": ar(published)}
    for page in (EN, AR, TERMS, TERMS_AR):
        html = page.read_text(encoding="utf-8")
        if not MARK.search(html):
            sys.exit(f"{page.name} has no marks left: its date is already written")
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
    print(f"live and in force for everyone on {en(published)}, consent version {version}")


def ready():
    left = [p.name for p in (EN, AR, TERMS, TERMS_AR) if MARK.search(p.read_text(encoding="utf-8"))]
    if left:
        sys.exit("No date yet in " + ", ".join(left) + ": run scripts/legal/privacy_release.py date <yyyy-MM-dd>")
    print("the legal pages carry their date")


if __name__ == "__main__":
    args = sys.argv[1:]
    if args == ["app-file"]:
        app_file()
    elif len(args) == 2 and args[0] == "date":
        set_date(date.fromisoformat(args[1]))
    elif args == ["ready"]:
        ready()
    else:
        sys.exit(__doc__)
