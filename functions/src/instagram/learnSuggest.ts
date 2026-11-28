/**
 * "Suggest answers" (Status `learn_suggest = request`, a button in the Control Room): the open questions the agent could not answer
 * (Learn tab) get a draft answer written ONLY from the brand's knowledge, in one model call, into the Learn tab's column G. The owner
 * edits or approves each one in the console (it then becomes an owner answer); nothing reaches people unreviewed.
 * Pure prompt + parser here (unit-tested); the sheet step lives in sheetsBridge.ts.
 */
import { sanitizeReply } from "./aiAgent";

export interface OpenQuestion { row: number; question: string; lang: string }

export const SUGGEST_MAX = 15;
/** The marker for a question the knowledge does not cover: the owner writes that answer. */
export const NOT_IN_KNOWLEDGE = "(not in the knowledge yet: please write this answer)";

/** Learn tab rows (A at, B lang, C question, D asked, E status, F id, G suggestion) → open questions without a suggestion. */
export function openQuestions(rows: string[][], max = SUGGEST_MAX): OpenQuestion[] {
  const out: OpenQuestion[] = [];
  rows.forEach((r, i) => {
    if (i === 0 || out.length >= max) return; // header
    const status = String(r[4] ?? "").trim().toLowerCase();
    const q = String(r[2] ?? "").trim();
    if (!q || (status && status !== "open") || String(r[6] ?? "").trim()) return;
    out.push({ row: i + 1, question: q.slice(0, 400), lang: String(r[1] ?? "en").slice(0, 5) || "en" });
  });
  return out;
}

export function suggestPrompt(brandName: string, questions: OpenQuestion[]): { system: string; user: string } {
  return {
    system: `You draft answers for ${brandName}'s owner to review. Use ONLY the KNOWLEDGE. If the knowledge does not answer a question, answer exactly "${NOT_IN_KNOWLEDGE}". Never invent prices, dates, features or policies. Each answer: 1-3 short sentences, plain text, in the language of the question. Return ONLY JSON: {"answers": [{"n": number, "answer": string}]}.`,
    user: questions.map((q, i) => `${i + 1}. [${q.lang}] ${q.question}`).join("\n"),
  };
}

export const SUGGEST_SCHEMA: Record<string, unknown> = {
  type: "object", additionalProperties: false, required: ["answers"],
  properties: { answers: { type: "array", items: { type: "object", additionalProperties: false, required: ["n", "answer"], properties: { n: { type: "integer" }, answer: { type: "string" } } } } },
};

/** Model JSON → sheet row → suggestion (skips unknown numbers; links and length cleaned like a reply). */
export function parseSuggestions(raw: string, questions: OpenQuestion[]): Array<{ row: number; text: string }> {
  const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return [];
  let j: { answers?: Array<{ n?: unknown; answer?: unknown }> };
  try { j = JSON.parse(raw.slice(start, end + 1)); } catch { return []; }
  return (j.answers ?? []).flatMap((a) => {
    const q = questions[Number(a.n) - 1];
    const text = typeof a.answer === "string" ? sanitizeReply(a.answer.replace(/\s+/g, " ")) : "";
    return q && text ? [{ row: q.row, text }] : [];
  });
}
