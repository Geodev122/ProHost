/**
 * Office lead helpers (pure): when a lead doc is complete enough to record, and the doc as the OfficeLead that recordOfficeLead
 * takes. Used by agentAdapter (`recordLead`, leads the social agent collected) and by websiteOfficeLead's fallback. The trigger
 * that used to record `ig_leads` here (onOfficeLeadSaved) was removed with the agent code on 10 Dec 2026 (G4): leads now arrive
 * from the agent project through agentAdapter, or are recorded directly by the website form when the hand-over fails.
 */
import { isPlausibleEmail } from "../lib/emailRateLimit";
import { normalizeWhatsApp, profession } from "../lib/officeLeadFields";
import type { OfficeLead } from "./officeLeads";

const str = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

/** The recording key when this lead doc should be recorded now, else null. */
export function needsRecording(d: Record<string, unknown> | undefined): string | null {
  if (!d || d.kind !== "office_owner") return null;
  const email = str(d.email, 254).toLowerCase();
  const wa = normalizeWhatsApp(d.whatsapp);
  if (!isPlausibleEmail(email) || !wa) return null;
  const key = `${email}|${wa}`;
  return d.recordedFor === key ? null : key;
}

/** The lead doc as the OfficeLead the email/contact-book code takes. */
export function leadFromDoc(d: Record<string, unknown>): OfficeLead {
  const dm = d.source === "instagram_dm";
  return {
    name: str(d.name, 100) || "(no name)", email: str(d.email, 254).toLowerCase(), whatsapp: normalizeWhatsApp(d.whatsapp) ?? "",
    profession: profession(d.profession), city: str(d.city, 80), message: str(d.message, 600),
    lang: str(d.lang, 5).startsWith("ar") ? "ar" : "en", utm: str(d.utm, 200),
    origin: dm ? "dm" : "form", instagram: str(d.instagram, 60),
  };
}
