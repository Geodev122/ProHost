import { esc, layout } from "../lib/emailTemplates";
import { Prospect } from "./prospect";
import { segmentById } from "./signals";
import { DemandItem } from "./store";

/**
 * The evening email: today's prospects (High, then Medium), the Low-fit candidates, demand seen (people looking for a
 * room — future ProHost renters), counts per source, spend against the cap and any health problem. Every value is
 * escaped: names and snippets come from the public web.
 */

export interface DigestInput {
  day: string;
  mode: "dry-run" | "live";
  prospects: Prospect[];
  demand: DemandItem[];
  counts: Record<string, number>;
  budgetLine: string;
  health: string[];
  sheetUrl: string;
}

const th = (s: string) => `<th style="text-align:left;padding:6px 8px;border-bottom:2px solid #2B5A8C;font-size:12px;color:#2B5A8C">${s}</th>`;
const td = (s: string) => `<td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:13px;vertical-align:top">${s}</td>`;

function link(url: string, label: string): string {
  return /^https?:\/\//i.test(url) ? `<a href="${esc(url)}" style="color:#2B5A8C">${esc(label)}</a>` : esc(label);
}

function profileLabel(p: Prospect): string {
  if (p.instagram) return `@${p.instagram}`;
  if (p.facebook) return "Facebook";
  try { return new URL(p.sourceLink).hostname.replace(/^www\./, ""); } catch { return "link"; }
}

function row(p: Prospect): string {
  const seg = segmentById(p.segment)?.label ?? "";
  const contact = [
    ...p.phones.slice(0, 2).map((ph) => `<a href="https://wa.me/${esc(ph.replace(/^\+/, ""))}" style="color:#2B5A8C">${esc(ph)}</a>`),
    ...p.emails.slice(0, 2).map((e) => `<a href="mailto:${esc(e)}" style="color:#2B5A8C">${esc(e)}</a>`),
  ].join("<br>") || "<span style=\"color:#9ca3af\">—</span>";
  const why = p.excerpt ? `“${esc(p.excerpt.slice(0, 140))}”` : esc(p.reasons.slice(0, 2).join("; "));
  return `<tr>${td(`<b>${esc(p.name || profileLabel(p))}</b><br><span style="color:#6b7280">${esc(seg)}${p.city ? ` · ${esc(p.city)}` : ""}</span>`)}` +
    `${td(`${link(p.sourceLink, profileLabel(p))}${p.postUrl && p.postUrl !== p.sourceLink ? `<br>${link(p.postUrl, "post")}` : ""}${p.website ? `<br>${link(p.website, "website")}` : ""}`)}` +
    `${td(contact)}${td(`<b>${esc(p.fit)}</b><br><span style="color:#6b7280">${why}</span>`)}</tr>`;
}

function table(ps: Prospect[]): string {
  return `<table style="border-collapse:collapse;width:100%">${`<tr>${th("Prospect")}${th("Account")}${th("Phone / email")}${th("Fit · why")}</tr>`}${ps.map(row).join("")}</table>`;
}

export function buildDigest(i: DigestInput): { subject: string; html: string; text: string } {
  const rank = (p: Prospect) => (p.fit === "High" ? 0 : p.fit === "Medium" ? 1 : 2);
  const worthy = i.prospects.filter((p) => p.fit !== "Low").sort((a, b) => rank(a) - rank(b) || a.segment - b.segment);
  const low = i.prospects.filter((p) => p.fit === "Low").slice(0, 25);
  const high = worthy.filter((p) => p.fit === "High").length;
  const dry = i.mode === "dry-run";
  const subject = `[ProHost Research] ${worthy.length} new prospect${worthy.length === 1 ? "" : "s"} — ${i.day}${dry ? " (dry run)" : ""}`;

  const sources = Object.entries(i.counts).filter(([k, v]) => k.startsWith("src_") && v > 0)
    .map(([k, v]) => `${esc(k.slice(4).replace(/_/g, " "))}: ${v}`).join(" · ") || "none";
  const parts: string[] = [];
  parts.push(`<h2 style="margin:0 0 6px;color:#0f172a">${worthy.length} new prospect${worthy.length === 1 ? "" : "s"} today</h2>`);
  parts.push(`<p style="margin:0 0 14px;color:#475569">${high} high fit · ${worthy.length - high} medium · ${low.length} low (not in the sheet). ` +
    (dry ? "<b>Dry run:</b> nothing was written to the sheet yet." : `Added to ${link(i.sheetUrl, "ProHost Premium Leads")} with Status New.`) + "</p>");
  if (worthy.length) parts.push(table(worthy));
  else parts.push(`<p style="color:#475569">No new High or Medium prospects today.</p>`);
  if (low.length) {
    parts.push(`<h3 style="margin:22px 0 6px;color:#0f172a">Low fit (check by hand)</h3>`);
    parts.push(`<p style="margin:0 0 8px;color:#6b7280;font-size:12px">No phone or email published, or the location is unclear.</p>`);
    parts.push(table(low));
  }
  if (i.demand.length) {
    parts.push(`<h3 style="margin:22px 0 6px;color:#0f172a">Demand seen: people looking for a room</h3><ul style="padding-left:18px;margin:0">`);
    for (const d of i.demand.slice(0, 15)) parts.push(`<li style="margin:0 0 6px;font-size:13px">${link(d.link, d.text.slice(0, 140))}${d.city ? ` <span style="color:#6b7280">· ${esc(d.city)}</span>` : ""}</li>`);
    parts.push("</ul>");
  }
  parts.push(`<h3 style="margin:22px 0 6px;color:#0f172a">Run</h3>`);
  parts.push(`<p style="margin:0 0 6px;font-size:13px;color:#475569">Found by source: ${sources}</p>`);
  parts.push(`<p style="margin:0 0 6px;font-size:13px;color:#475569">Budget: ${esc(i.budgetLine)}</p>`);
  if (i.health.length) parts.push(`<p style="margin:0 0 6px;font-size:13px;color:#b91c1c">Needs attention: ${i.health.map(esc).join(" · ")}</p>`);
  parts.push(`<p style="margin:14px 0 0;font-size:12px;color:#94a3b8">Public posts, profiles and pages only; contacts are exactly as each business published them. ` +
    `"Web (unverified)" in the Source column means the contact was only seen in search results. Nobody was contacted.</p>`);

  const text = [
    subject, "",
    ...worthy.map((p) => `${p.fit} · ${p.name} · ${segmentById(p.segment)?.label ?? ""}${p.city ? ` · ${p.city}` : ""} · ${p.sourceLink} · ${[...p.phones, ...p.emails].join(", ") || "no contact"}`),
    ...(low.length ? ["", "Low fit:", ...low.map((p) => `${p.name} · ${p.sourceLink}`)] : []),
    ...(i.demand.length ? ["", "Demand seen:", ...i.demand.slice(0, 15).map((d) => `${d.text.slice(0, 120)} · ${d.link}`)] : []),
    "", `Budget: ${i.budgetLine}`, ...(i.health.length ? [`Needs attention: ${i.health.join(" · ")}`] : []),
  ].join("\n");

  return { subject, html: layout(subject, parts.join("\n"), `${worthy.length} prospects · ${high} high fit`), text };
}
