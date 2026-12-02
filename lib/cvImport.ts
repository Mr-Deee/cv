import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { normalizeResume, uid, type ResumeData } from "./types";

// ---------------------------------------------------------------------------
// 1. Text extraction (PDF, Word .docx, plain text / Markdown / RTF)
// ---------------------------------------------------------------------------

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type UploadKind = "pdf" | "docx" | "text" | "rtf";

export function detectKind(fileName: string, mime: string): UploadKind | null {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf" || mime === "application/pdf") return "pdf";
  if (ext === "docx" || mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "docx";
  if (ext === "rtf" || mime === "application/rtf" || mime === "text/rtf") return "rtf";
  if (["txt", "md", "markdown", "text"].includes(ext) || mime.startsWith("text/")) return "text";
  return null;
}

type PdfItem = { str: string; x: number; y: number; h: number; w: number };

function toRows(items: PdfItem[]): PdfItem[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: PdfItem[][] = [];
  for (const it of sorted) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - it.y) <= Math.max(2, it.h * 0.4)) row.push(it);
    else rows.push([it]);
  }
  rows.forEach((r) => r.sort((a, b) => a.x - b.x));
  return rows;
}

/** Text rows (PDF y grows upwards), with blank lines at paragraph gaps. */
function rowsToLines(items: PdfItem[]): string[] {
  const out: string[] = [];
  let prevY: number | null = null;
  for (const row of toRows(items)) {
    let line = "";
    let lastEnd: number | null = null;
    for (const it of row) {
      // Whitespace items often span a gap; skip them so the real distance between words is measured.
      if (!it.str.trim()) continue;
      const gap = lastEnd === null ? 0 : it.x - lastEnd;
      if (line && gap > it.h * 2.5) line += "   "; // big horizontal gap: keep visible separation
      else if (line && gap > it.h * 0.2 && !line.endsWith(" ") && !it.str.startsWith(" ")) line += " ";
      line += it.str;
      lastEnd = it.x + it.w;
    }
    const y = row[0].y;
    if (prevY !== null && prevY - y > row[0].h * 2) out.push(""); // paragraph gap
    prevY = y;
    if (line.trim()) out.push(line.trimEnd());
  }
  return out;
}

/**
 * Finds the x position of a column gutter: a vertical line that many rows have a big gap at
 * and that (almost) no text crosses. Returns null for single-column pages.
 */
function findColumnSplit(items: PdfItem[]): number | null {
  const real = items.filter((it) => it.str.trim());
  if (real.length < 12) return null;
  const votes = new Map<number, number>();
  for (const row of toRows(real)) {
    for (let i = 1; i < row.length; i++) {
      const prev = row[i - 1], cur = row[i];
      if (cur.x - (prev.x + prev.w) > Math.max(cur.h * 2.5, 18)) {
        const k = Math.round(cur.x / 6) * 6;
        votes.set(k, (votes.get(k) ?? 0) + 1);
      }
    }
  }
  const candidates = [...votes.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  for (const [x] of candidates) {
    // The gutter sits just left of where the right column starts.
    const xs = x - 4;
    const crossing = real.filter((it) => it.x < xs - 1 && it.x + it.w > xs + 1).length;
    const left = real.filter((it) => it.x < xs).length;
    const right = real.length - left;
    if (crossing / real.length < 0.04 && left >= 5 && right >= 5) {
      // A left column that only holds section labels ("EDUCATION", "PROFESSIONAL EXPERIENCE") is not a real
      // column: keep each label on its row so it stays next to its content.
      const leftRows = toRows(real.filter((it) => it.x < xs)).map((r) => r.map((it) => it.str).join(" ").trim());
      const labelRows = leftRows.filter((t) => t === t.toUpperCase() && /[A-Z]{3}/.test(t) && t.split(/\s+/).length <= 3).length;
      if (labelRows >= leftRows.length * 0.6) return null;
      return xs;
    }
  }
  return null;
}

/** PDF → lines, rebuilt from text positions so columns/rows come out in reading order. */
async function pdfToText(buf: Uint8Array): Promise<string> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(buf);
  const out: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const items: PdfItem[] = [];
    for (const it of content.items as Array<{ str?: string; transform?: number[]; height?: number; width?: number }>) {
      if (typeof it.str !== "string" || !it.transform) continue;
      items.push({ str: it.str, x: it.transform[4], y: it.transform[5], h: it.height || 10, w: it.width ?? it.str.length * (it.height || 10) * 0.5 });
    }
    // Two-column layouts (sidebar + main): read each column top to bottom instead of across both.
    const split = findColumnSplit(items);
    if (split === null) out.push(...rowsToLines(items));
    else {
      out.push(...rowsToLines(items.filter((it) => it.x < split)));
      out.push("");
      out.push(...rowsToLines(items.filter((it) => it.x >= split)));
    }
    out.push("");
  }
  await pdf.destroy?.();
  return out.join("\n");
}

/** Word → HTML (images inlined as data URLs). Used for text extraction and to show the original. */
export async function docxToHtml(buf: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.convertToHtml({ buffer: buf });
  return value;
}

async function docxToText(buf: Buffer): Promise<string> {
  // HTML keeps list items & paragraphs distinct; convert to lines with bullets.
  const html = await docxToHtml(buf);
  return html
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/(p|h\d|li|tr|div)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/t[dh]>/gi, "   ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function rtfToText(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\'[0-9a-f]{2}/gi, "")
    .replace(/\\[a-z]+-?\d* ?/gi, "")
    .replace(/[{}]/g, "");
}

export async function extractText(kind: UploadKind, buf: Buffer): Promise<string> {
  let text: string;
  if (kind === "pdf") text = await pdfToText(new Uint8Array(buf));
  else if (kind === "docx") text = await docxToText(buf);
  else if (kind === "rtf") text = rtfToText(buf.toString("utf8"));
  else text = buf.toString("utf8");
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]/g, " ")
    .replace(/[ ]{4,}/g, "   ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------------------------------------------------------------------------
// 2. Heuristic parser (offline) — see cvParse.ts
// ---------------------------------------------------------------------------

export { heuristicParse } from "./cvParse";

// ---------------------------------------------------------------------------
// 3. Optional: AI parsing with Claude (set ANTHROPIC_API_KEY to enable)
// ---------------------------------------------------------------------------

export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;

const str = { type: "string" } as const;
const obj = (props: Record<string, unknown>) => ({
  type: "object",
  properties: props,
  required: Object.keys(props),
  additionalProperties: false,
});
const arr = (props: Record<string, unknown>) => ({ type: "array", items: obj(props) });

const RESUME_SCHEMA = obj({
  personal: obj({ fullName: str, jobTitle: str, email: str, phone: str, location: str, website: str, linkedin: str, github: str }),
  summary: str,
  experience: arr({ jobTitle: str, company: str, location: str, startDate: str, endDate: str, current: { type: "boolean" }, description: str }),
  education: arr({ degree: str, school: str, location: str, startDate: str, endDate: str, description: str }),
  skills: arr({ name: str, level: { type: "integer" } }),
  languages: arr({ name: str, level: str }),
  certifications: arr({ name: str, issuer: str, date: str }),
  projects: arr({ name: str, link: str, description: str }),
  references: arr({ name: str, position: str, company: str, contact: str }),
  interests: str,
});

const AI_INSTRUCTIONS = `Extract this CV/résumé into the JSON schema so it can be edited in a CV builder.
- Copy the person's wording; don't invent, embellish or summarise content. Use "" for anything missing.
- Dates: "YYYY-MM" when a month is given, otherwise "YYYY". For an ongoing role set current=true and endDate="".
- description fields: one achievement/responsibility per line, separated by "\\n", without bullet characters.
- skills.level: 1-5 (use 4 when the CV doesn't say).
- interests: comma-separated.
- Content that fits no field (awards, volunteering, publications…) goes into projects (one entry per item) or certifications, whichever fits better.`;

export async function aiParse(kind: UploadKind, buf: Buffer, text: string): Promise<ResumeData> {
  const { default: AnthropicClient } = await import("@anthropic-ai/sdk");
  const client = new AnthropicClient();

  // PDFs go to Claude as documents so scanned/designed CVs are read visually too.
  const source: Anthropic.Beta.BetaContentBlockParam =
    kind === "pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: buf.toString("base64") } }
      : { type: "text", text: `<cv>\n${text}\n</cv>` };

  const response = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: RESUME_SCHEMA } },
    messages: [{ role: "user", content: [source, { type: "text", text: AI_INSTRUCTIONS }] }],
  });

  if (response.stop_reason === "refusal") throw new Error("AI parser declined this document");
  if (response.stop_reason === "max_tokens") throw new Error("AI output was cut off");
  const block = response.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") throw new Error("AI parser returned no text");

  const parsed = JSON.parse(block.text) as Record<string, unknown>;
  const withIds = (xs: unknown) => (Array.isArray(xs) ? xs.map((x) => ({ id: uid(), ...(x as object) })) : []);
  return normalizeResume({
    ...parsed,
    personal: { ...(parsed.personal as object), photo: "" },
    experience: withIds(parsed.experience),
    education: withIds(parsed.education),
    skills: withIds(parsed.skills).map((s) => ({ ...s, level: Math.min(5, Math.max(1, Number((s as { level?: number }).level) || 4)) })),
    languages: withIds(parsed.languages),
    certifications: withIds(parsed.certifications),
    projects: withIds(parsed.projects),
    references: withIds(parsed.references),
  });
}
