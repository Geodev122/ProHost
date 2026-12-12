/**
 * Text normalisation shared by the research agent's matchers: one form for English, French, Franco-Arabic and Arabic
 * (Lebanese dialect) so a keyword list written once matches every spelling people use in captions and bios.
 */

const ARABIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g;

/** Arabic-Indic and Persian digits → ASCII. */
export function asciiDigits(s: string): string {
  return s.replace(ARABIC_DIGITS, (d) => {
    const c = d.charCodeAt(0);
    return String(c >= 0x06f0 ? c - 0x06f0 : c - 0x0660);
  });
}

/**
 * Lower case, Latin accents removed, Arabic letters folded (أإآٱ→ا, ى→ي, ة→ه, ؤ→و, ئ→ي), harakat, hamza marks and tatweel removed,
 * digits made ASCII, hashtag/underscore/punctuation turned into spaces, whitespace collapsed.
 */
export function norm(input: string): string {
  let s = asciiDigits(String(input ?? "")).toLowerCase();
  s = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  s = s.replace(/[\u064B-\u065F\u0670\u0640]/g, ""); // harakat, and the hamza marks NFKD splits off أ إ آ ؤ ئ
  s = s.replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
  s = s.replace(/[#_*~|•·,;:!?()[\]{}"“”«»'’`/\\<>=+]/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

const HAS_ARABIC = /[\u0600-\u06FF]/;

/** A normalised keyword as a matcher: Latin words need word boundaries, Arabic stems match inside words (ال، و، ب prefixes, plurals). */
export function matcher(keyword: string): (text: string) => boolean {
  const k = norm(keyword);
  if (!k) return () => false;
  if (HAS_ARABIC.test(k)) return (t) => t.includes(k);
  const re = new RegExp(`(?:^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")}(?:$|[^a-z0-9])`);
  return (t) => re.test(t);
}

/** Compiles a keyword list once; returns the keywords found in an already-normalised text. */
export function compile(keywords: readonly string[]): (normText: string) => string[] {
  const ms = keywords.map((k) => ({ k, m: matcher(k) }));
  return (t) => ms.filter((x) => x.m(t)).map((x) => x.k);
}

/** Short single-line excerpt around the first hit (for Notes and the digest). */
export function excerpt(text: string, max = 140): string {
  const one = String(text ?? "").replace(/\s+/g, " ").trim();
  return one.length <= max ? one : `${one.slice(0, max - 1).trimEnd()}…`;
}
