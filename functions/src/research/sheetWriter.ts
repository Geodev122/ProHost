import { google, sheets_v4 } from "googleapis";
import { keysFromSheetRow } from "./prospect";

/**
 * The ProHost Premium Leads sheet (the sheet behind the ProHost Premium Management page). The agent only APPENDS rows
 * (columns A–O, ID empty, Status "New") and reads B–N to avoid duplicates and G (Status) for owner feedback. It never
 * edits or deletes existing rows. The functions' service account must be an Editor of the sheet.
 */

export async function sheetsClient(): Promise<sheets_v4.Sheets> {
  const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  return google.sheets({ version: "v4", auth });
}

export interface SheetIndex {
  keys: Set<string>;
  /** For feedback learning: the Notes cell (starts with "[Segment label]") and Status of each row. */
  feedback: Array<{ segmentLabel: string; status: string }>;
  rows: number;
}

export function indexRows(rows: string[][]): SheetIndex {
  const keys = new Set<string>();
  const feedback: SheetIndex["feedback"] = [];
  for (const r of rows) {
    for (const k of keysFromSheetRow(r)) keys.add(k);
    const notes = String(r[13] ?? "");
    const status = String(r[6] ?? "");
    if (notes.startsWith("[") && status) feedback.push({ segmentLabel: notes, status });
  }
  return { keys, feedback, rows: rows.length };
}

export async function readSheetIndex(sheetId: string, tab: string, client?: sheets_v4.Sheets): Promise<SheetIndex> {
  const sheets = client ?? (await sheetsClient());
  const res = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range: `${tab}!A2:O`, valueRenderOption: "FORMATTED_VALUE" });
  return indexRows((res.data.values ?? []) as string[][]);
}

/** Appends rows after the last row of the Leads table. RAW: nothing is parsed as a formula. */
export async function appendRows(sheetId: string, tab: string, rows: string[][], client?: sheets_v4.Sheets): Promise<number> {
  if (!rows.length) return 0;
  const sheets = client ?? (await sheetsClient());
  const res = await sheets.spreadsheets.values.append({
    spreadsheetId: sheetId, range: `${tab}!A:O`, valueInputOption: "RAW", insertDataOption: "INSERT_ROWS", requestBody: { values: rows },
  });
  return res.data.updates?.updatedRows ?? rows.length;
}

/** Header check used by the probe: the agent writes by position, so the columns must still be where it expects them. */
export const EXPECTED_HEADER = ["ID", "Prospect", "Segment", "Country", "City", "Fit", "Status", "Contact", "Title", "Email", "Phone", "Website", "Source link", "Notes", "Source"];

export async function checkHeader(sheetId: string, tab: string, client?: sheets_v4.Sheets): Promise<{ ok: boolean; found: string[] }> {
  const sheets = client ?? (await sheetsClient());
  const res = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range: `${tab}!A1:O1` });
  const found = ((res.data.values ?? [])[0] ?? []).map(String);
  return { ok: EXPECTED_HEADER.every((h, i) => (found[i] ?? "").trim().toLowerCase() === h.toLowerCase()), found };
}
