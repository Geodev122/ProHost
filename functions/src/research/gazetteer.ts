import { compile, norm } from "./text";

/**
 * Lebanon place names (English / French / Franco spellings and Arabic) → the city label written to the sheet.
 * Ambiguous words are left out on purpose: "صور" also means "photos", "Sour"/"Mina" are common words or names.
 */
export interface Place { label: string; names: string[] }

export const PLACES: Place[] = [
  { label: "Beirut", names: ["beirut", "beyrouth", "bayrut", "بيروت"] },
  { label: "Beirut (Hamra)", names: ["hamra", "الحمرا"] },
  { label: "Beirut (Achrafieh)", names: ["achrafieh", "ashrafieh", "achrafiyeh", "ashrafiyeh", "الاشرفيه"] },
  { label: "Beirut (Verdun)", names: ["verdun", "فردان"] },
  { label: "Beirut (Badaro)", names: ["badaro", "بدارو"] },
  { label: "Beirut (Gemmayzeh)", names: ["gemmayzeh", "gemmayze", "الجميزه"] },
  { label: "Beirut (Mar Mikhael)", names: ["mar mikhael", "mar mkhael", "مار مخايل"] },
  { label: "Beirut (Ras Beirut)", names: ["ras beirut", "راس بيروت"] },
  { label: "Beirut (Raouche)", names: ["raouche", "rawsheh", "الروشه"] },
  { label: "Beirut (Sodeco)", names: ["sodeco", "سوديكو"] },
  { label: "Beirut (Mazraa)", names: ["mazraa", "المزرعه"] },
  { label: "Beirut (Tariq el Jdideh)", names: ["tariq el jdideh", "tarik el jdide", "طريق الجديده"] },
  { label: "Beirut (Downtown)", names: ["downtown beirut", "beirut downtown", "saifi", "وسط بيروت"] },
  { label: "Beirut (Furn el Chebbak)", names: ["furn el chebbak", "furn el shebbak", "فرن الشباك"] },
  { label: "Beirut (Jnah)", names: ["jnah", "الجناح"] },
  { label: "Beirut (Clemenceau)", names: ["clemenceau", "كليمنصو"] },
  { label: "Beirut (Koraytem)", names: ["koraytem", "قريطم"] },
  { label: "Beirut (Ain el Mreisseh)", names: ["ain el mreisseh", "عين المريسه"] },
  { label: "Sin el Fil", names: ["sin el fil", "sin el-fil", "سن الفيل"] },
  { label: "Hazmieh", names: ["hazmieh", "hazmiyeh", "الحازميه"] },
  { label: "Baabda", names: ["baabda", "بعبدا"] },
  { label: "Hadath", names: ["hadath", "الحدث"] },
  { label: "Furn el Chebbak", names: [] },
  { label: "Dahieh", names: ["dahieh", "dahiyeh", "haret hreik", "ghobeiry", "chiyah", "الضاحيه", "حاره حريك", "الغبيري", "الشياح"] },
  { label: "Bir Hassan", names: ["bir hassan", "بئر حسن", "بير حسن"] },
  { label: "Choueifat", names: ["choueifat", "الشويفات"] },
  { label: "Khalde", names: ["khalde", "khaldeh", "خلده"] },
  { label: "Aramoun", names: ["aramoun", "عرمون"] },
  { label: "Bchamoun", names: ["bchamoun", "بشامون"] },
  { label: "Aley", names: ["aley", "عاليه"] },
  { label: "Damour", names: ["damour", "الدامور"] },
  { label: "Chouf", names: ["chouf", "shouf", "baakleen", "beiteddine", "deir el qamar", "الشوف", "بعقلين", "بيت الدين", "دير القمر"] },
  { label: "Dekwaneh", names: ["dekwaneh", "dekwane", "الدكوانه"] },
  { label: "Jdeideh", names: ["jdeideh", "jdeidet el metn", "jdaideh", "الجديده"] },
  { label: "Bourj Hammoud", names: ["bourj hammoud", "burj hammoud", "برج حمود"] },
  { label: "Mkalles", names: ["mkalles", "المكلس"] },
  { label: "Fanar", names: ["fanar", "الفنار"] },
  { label: "Mansourieh", names: ["mansourieh", "المنصوريه"] },
  { label: "Antelias", names: ["antelias", "انطلياس"] },
  { label: "Naccache", names: ["naccache", "النقاش"] },
  { label: "Rabieh", names: ["rabieh", "الرابيه"] },
  { label: "Dbayeh", names: ["dbayeh", "dbayé", "ضبيه"] },
  { label: "Zalka", names: ["zalka", "الزلقا"] },
  { label: "Jal el Dib", names: ["jal el dib", "jal el deeb", "جل الديب"] },
  { label: "Broummana", names: ["broummana", "brummana", "برمانا"] },
  { label: "Bikfaya", names: ["bikfaya", "بكفيا"] },
  { label: "Metn", names: ["metn", "el metn", "المتن"] },
  { label: "Jounieh", names: ["jounieh", "jounie", "جونيه"] },
  { label: "Kaslik", names: ["kaslik", "الكسليك"] },
  { label: "Zouk Mosbeh", names: ["zouk mosbeh", "zouk mosbieh", "ذوق مصبح"] },
  { label: "Zouk Mikael", names: ["zouk mikael", "zouk mkayel", "ذوق مكايل"] },
  { label: "Adma", names: ["adma", "ادما"] },
  { label: "Ghazir", names: ["ghazir", "غزير"] },
  { label: "Ajaltoun", names: ["ajaltoun", "عجلتون"] },
  { label: "Kesrouan", names: ["kesrouan", "keserwan", "كسروان"] },
  { label: "Byblos", names: ["byblos", "jbeil", "jbail", "جبيل"] },
  { label: "Amchit", names: ["amchit", "عمشيت"] },
  { label: "Batroun", names: ["batroun", "البترون"] },
  { label: "Tripoli", names: ["tripoli", "trablos", "trablous", "طرابلس"] },
  { label: "Tripoli (Mina)", names: ["el mina tripoli", "الميناء"] },
  { label: "Zgharta", names: ["zgharta", "ehden", "زغرتا", "اهدن"] },
  { label: "Koura", names: ["koura", "الكوره"] },
  { label: "Chekka", names: ["chekka", "شكا"] },
  { label: "Akkar", names: ["akkar", "halba", "عكار", "حلبا"] },
  { label: "Saida", names: ["saida", "sidon", "صيدا"] },
  { label: "Tyre", names: ["tyre lebanon", "sour lebanon", "مدينه صور"] },
  { label: "Nabatieh", names: ["nabatieh", "nabatiyeh", "النبطيه"] },
  { label: "Jezzine", names: ["jezzine", "جزين"] },
  { label: "Marjayoun", names: ["marjayoun", "مرجعيون"] },
  { label: "Zahle", names: ["zahle", "zahleh", "زحله"] },
  { label: "Chtaura", names: ["chtaura", "chtoura", "شتوره"] },
  { label: "Bar Elias", names: ["bar elias", "برالياس"] },
  { label: "Baalbek", names: ["baalbek", "بعلبك"] },
  { label: "Hermel", names: ["hermel", "الهرمل"] },
  { label: "Bekaa", names: ["bekaa", "beqaa", "البقاع"] },
].filter((p) => p.names.length);

/** Cities the planner rotates through for searches (English, Arabic). Beirut appears in more queries than the others. */
export const SEARCH_CITIES: Array<{ en: string; ar: string; weight: number }> = [
  { en: "Beirut", ar: "بيروت", weight: 4 }, { en: "Jounieh", ar: "جونية", weight: 2 }, { en: "Achrafieh", ar: "الأشرفية", weight: 2 },
  { en: "Hamra", ar: "الحمرا", weight: 2 }, { en: "Verdun", ar: "فردان", weight: 1 }, { en: "Jdeideh", ar: "الجديدة", weight: 1 },
  { en: "Antelias", ar: "انطلياس", weight: 1 }, { en: "Dbayeh", ar: "ضبية", weight: 1 }, { en: "Hazmieh", ar: "الحازمية", weight: 1 },
  { en: "Baabda", ar: "بعبدا", weight: 1 }, { en: "Sin el Fil", ar: "سن الفيل", weight: 1 }, { en: "Zouk Mosbeh", ar: "ذوق مصبح", weight: 1 },
  { en: "Kaslik", ar: "الكسليك", weight: 1 }, { en: "Byblos", ar: "جبيل", weight: 1 }, { en: "Batroun", ar: "البترون", weight: 1 },
  { en: "Tripoli", ar: "طرابلس", weight: 2 }, { en: "Saida", ar: "صيدا", weight: 2 }, { en: "Tyre", ar: "صور", weight: 1 },
  { en: "Nabatieh", ar: "النبطية", weight: 1 }, { en: "Zahle", ar: "زحلة", weight: 1 }, { en: "Aley", ar: "عاليه", weight: 1 },
  { en: "Choueifat", ar: "الشويفات", weight: 1 }, { en: "Dekwaneh", ar: "الدكوانة", weight: 1 }, { en: "Broummana", ar: "برمانا", weight: 1 },
  { en: "Lebanon", ar: "لبنان", weight: 3 },
];

const LEBANON_WORDS = ["lebanon", "lebanese", "liban", "libanais", "لبنان", "لبناني", "لبنانيه"];
const FOREIGN_WORDS = [
  "dubai", "uae", "abu dhabi", "sharjah", "ajman", "saudi", "ksa", "riyadh", "jeddah", "dammam", "khobar", "qatar", "doha", "kuwait",
  "bahrain", "manama", "oman", "muscat", "egypt", "cairo", "jordan", "amman", "syria", "damascus", "iraq", "baghdad", "erbil", "istanbul",
  "turkey", "cyprus", "limassol", "nicosia", "paris", "london", "montreal", "toronto", "sydney", "dubai marina",
  "دبي", "الامارات", "ابوظبي", "ابو ظبي", "الشارقه", "السعوديه", "الرياض", "جده", "الدمام", "الخبر", "قطر", "الدوحه", "الكويت", "البحرين",
  "مسقط", "مصر", "القاهره", "الاردن", "سوريا", "دمشق", "العراق", "بغداد", "اربيل", "تركيا", "اسطنبول", "قبرص",
];

const placeMatchers = PLACES.map((p) => ({ label: p.label, find: compile(p.names) }));
const lebanonWords = compile(LEBANON_WORDS);
const foreignWords = compile(FOREIGN_WORDS);

/** The most specific Lebanese place named in the text (neighbourhoods before "Beirut"), or "". */
export function findPlace(text: string): string {
  const t = norm(text);
  let best = "";
  for (const p of placeMatchers) {
    if (!p.find(t).length) continue;
    if (!best || (best === "Beirut" && p.label.startsWith("Beirut"))) best = p.label;
    if (best !== "Beirut") break;
  }
  return best;
}

export interface CountrySignals { lebanon: number; foreign: number; foreignHits: string[] }

/** Lebanon vs elsewhere from words, places and phone prefixes. */
export function countrySignals(text: string, phones: string[] = []): CountrySignals {
  const t = norm(text);
  let lebanon = lebanonWords(t).length * 2 + (findPlace(text) ? 2 : 0);
  const foreignHits = foreignWords(t);
  let foreign = foreignHits.length * 2;
  for (const p of phones) {
    if (p.startsWith("+961")) lebanon += 3;
    else if (p.startsWith("+")) { foreign += 3; foreignHits.push(p.slice(0, 4)); }
  }
  if (/\.lb(?:[/\s"']|$)/i.test(text)) lebanon += 2;
  return { lebanon, foreign, foreignHits };
}

/** true = Lebanon, false = clearly elsewhere, null = unknown. */
export function isLebanon(s: CountrySignals): boolean | null {
  if (s.lebanon > 0 && s.lebanon >= s.foreign) return true;
  if (s.foreign > 0) return false;
  return null;
}
