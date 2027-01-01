/**
 * Why the system closed a request, in the reader's language. The stored reason stays the English sentence (the app translates it itself:
 * ServerTexts.kt, where each of these sentences must be too); a push is written once, so it is translated here. Pure.
 */
type Lang = "en" | "ar";

const SENTENCES: Record<string, string> = {
  "Choose at least one date.": "اختر تاريخًا واحدًا على الأقل",
  "The same slot was chosen twice.": "اختير الموعد نفسه مرتين",
  "The price changed. Please send a new request.": "تغيّر السعر. يرجى إرسال طلب جديد",
  "Choose a start date from today onward.": "اختر تاريخ بدء من اليوم فصاعدًا",
  "This room isn't rented by the month.": "لا تُؤجَّر هذه الغرفة بالشهر",
  "The host doesn't rent this room for part of that period.": "لا يؤجّر المضيف هذه الغرفة في جزء من هذه المدة",
  "Part of that period is already booked.": "جزء من هذه المدة محجوز",
  "This listing is no longer available.": "لم يعد هذا الإعلان متاحًا",
  "This room is no longer available.": "لم تعد هذه الغرفة متاحة",
  "This space is no longer available.": "لم تعد هذه المساحة متاحة",
  "The total doesn't match the chosen times. Please send a new request.": "المجموع لا يطابق المواعيد المختارة. يرجى إرسال طلب جديد",
  "The number of attendees is outside this room's limits.": "عدد الحضور خارج حدود هذه الغرفة",
  "The price no longer matches this room's attendee pricing. Please send a new request.": "لم يعد السعر يطابق أسعار الحضور في هذه الغرفة. يرجى إرسال طلب جديد",
  "We couldn't confirm the price for this request. Please send it again.": "لم نتمكّن من تأكيد سعر هذا الطلب. يرجى إرساله مرة أخرى",
  "We couldn't confirm these dates. Please send the request again.": "لم نتمكّن من تأكيد هذه التواريخ. يرجى إرسال الطلب مرة أخرى",
  "You blocked this host. Unblock them in Profile › More › Blocked people to send a request.": "لقد حظرت هذا المضيف. ألغِ الحظر من الملف الشخصي › المزيد › المحظورون لإرسال طلب",
  "This space isn't available to you.": "هذه المساحة غير متاحة لك",
  "This space isn't priced per attendee.": "لا تُسعَّر هذه المساحة بعدد الحضور",
  "This room isn't priced per attendee.": "لا تُسعَّر هذه الغرفة بعدد الحضور",
  "The requested dates have passed.": "مضت التواريخ المطلوبة",
};

const DATED: Array<[RegExp, (x: string) => string]> = [
  [/^Choose at most (\d+) dates in one request\.$/, (n) => `اختر ${n} تاريخًا على الأكثر في الطلب الواحد`],
  [/^Choose between 1 and (\d+) months\.$/, (n) => `اختر بين شهر واحد و${n} شهرًا`],
  [/^(\d{4}-\d{2}-\d{2}) has already passed\.$/, (d) => `مضى تاريخ ${d}`],
  [/^(\d{4}-\d{2}-\d{2}) is too far ahead for this room\.$/, (d) => `تاريخ ${d} أبعد ممّا تسمح به هذه الغرفة`],
  [/^The host is closed on (\d{4}-\d{2}-\d{2})\.$/, (d) => `المضيف مغلق في ${d}`],
  [/^That time is no longer offered on (\d{4}-\d{2}-\d{2})\.$/, (d) => `لم يعد هذا الوقت متاحًا في ${d}`],
  [/^That time on (\d{4}-\d{2}-\d{2}) was just booked by someone else\.$/, (d) => `حجز شخص آخر هذا الوقت في ${d} قبل قليل`],
];

/** The system's [reason] in [lang], without its last full stop; null when it has no Arabic (never English inside an Arabic text). */
export function systemReason(reason: unknown, lang: Lang): string | null {
  const text = typeof reason === "string" ? reason.trim() : "";
  if (!text) return null;
  if (lang === "en") return text.replace(/\.$/, "");
  if (SENTENCES[text]) return SENTENCES[text];
  for (const [pattern, ar] of DATED) {
    const m = pattern.exec(text);
    if (m) return ar(m[1]);
  }
  return null;
}

/** CancellationReasonCode (DataModels.kt) as the app names it. OTHER says nothing by itself: the person's note does. */
const CANCELLATION: Record<string, [string, string]> = {
  SCHEDULE_CONFLICT: ["schedule or availability conflict", "تعارض في المواعيد أو التوفّر"],
  FOUND_ALTERNATIVE_SPACE: ["found an alternative space", "وجد مساحة بديلة"],
  PRACTICE_RELOCATION_OR_CLOSURE: ["practice relocation or closure", "انتقال العيادة أو إغلاقها"],
  PROPERTY_CONDITION_ISSUE: ["property condition issue", "مشكلة في حالة المكان"],
  MUTUAL_AGREEMENT: ["mutual agreement", "اتفاق متبادل بين الطرفين"],
};
const ACCOUNT_DELETED = "Account deleted"; // accountCleanup.ts

/** " (reason: note)" for a push about a cancelled booking; "" when neither was given. The note is the person's own words. */
export function cancellationReason(code: unknown, note: unknown, lang: Lang): string {
  const name = CANCELLATION[String(code ?? "")]?.[lang === "ar" ? 1 : 0];
  let words = typeof note === "string" ? note.replace(/\s+/g, " ").trim().slice(0, 140) : "";
  if (words === ACCOUNT_DELETED) words = lang === "ar" ? "حُذف الحساب" : "the account was deleted";
  const text = [name, words].filter(Boolean).join(": ");
  return text ? ` (${text})` : "";
}
