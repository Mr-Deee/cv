import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { emptyResume, normalizeResume, uid, type ResumeData } from "./types";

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
      if (!it.str) continue;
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
    if (crossing / real.length < 0.04 && left >= 5 && right >= 5) return xs;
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
// 2. Heuristic parser — works offline for most text-based CVs
// ---------------------------------------------------------------------------

type SectionKey =
  | "summary" | "experience" | "education" | "skills" | "languages"
  | "certifications" | "projects" | "references" | "interests" | "other";

const HEADINGS: [SectionKey, RegExp][] = [
  ["summary", /^(professional\s+|personal\s+|career\s+)?(summary|profile|about( me)?|objective|career objective|overview|introduction|personal statement)$/],
  ["experience", /^((professional|work|relevant|employment|career|job)\s+)?(experience|history|employment|work history|employment history|career history)( history)?$|^volunteer(ing)?( experience)?$|^internships?$/],
  ["education", /^(education|academic (background|qualifications|history)|qualifications|education (and|&) training|educational background)$/],
  ["skills", /^((key|core|technical|professional|relevant|soft|hard|it|computer)\s+)?(skills|competencies|competences|expertise|abilities|technologies|tools|strengths|capabilities)( (and|&) (abilities|tools|technologies|expertise))?$|^skills summary$|^areas of expertise$|^what i (bring|offer)$/],
  ["languages", /^languages?( skills)?$/],
  ["certifications", /^(certifications?|certificates?|licen[sc]es?( (and|&) certifications?)?|courses|training|awards?|honou?rs( (and|&) awards)?|achievements|accomplishments|awards (and|&) achievements)$/],
  ["projects", /^((key|selected|personal|academic)\s+)?projects$|^publications$|^portfolio$/],
  ["references", /^(references?|referees?)$/],
  ["interests", /^(interests|hobbies|hobbies (and|&) interests|personal interests|activities|extra-?curricular activities)$/],
];

function headingOf(line: string): SectionKey | null {
  const t = line.replace(/^[#*_\s]+|[*_:\s]+$/g, "").replace(/\s+/g, " ").trim();
  if (!t || t.length > 45) return null;
  const k = t.toLowerCase();
  for (const [key, re] of HEADINGS) if (re.test(k)) return key;
  return null;
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE = /(\+?\d[\d\s().-]{7,}\d)/;
const LINKEDIN = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/[^\s|,]+/i;
const GITHUB = /(?:https?:\/\/)?github\.com\/[^\s|,]+/i;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|dev|me|co|app|site|info|tech|xyz|ai|[a-z]{2})(?:\/[^\s|,]*)?/i;
const BULLET = /^\s*([•●▪■◦○·‣⁃∙*\-–—>➢➤✓✔]|\d+[.)])\s+/;

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", sept: "09", oct: "10", nov: "11", dec: "12",
};
const MONTH_RE = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const ONE_DATE = `(?:${MONTH_RE}\\s*,?\\s*\\d{4}|\\d{1,2}[/.-]\\d{4}|\\d{4}[/.-]\\d{1,2}|\\d{4})`;
const END_DATE = `(?:${ONE_DATE}|present|current|now|today|ongoing|date)`;
const RANGE = new RegExp(`(${ONE_DATE})\\s*(?:-|–|—|to|until|till)\\s*(${END_DATE})`, "i");
const SINGLE = new RegExp(`\\b(${MONTH_RE}\\s*,?\\s*\\d{4}|\\d{1,2}[/.-]\\d{4}|(?:19|20)\\d{2})\\b`, "i");

function normDate(s: string): string {
  const v = s.trim().toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ");
  let m = /^([a-z]+) ?(\d{4})$/.exec(v);
  if (m && MONTHS[m[1].slice(0, 3)]) return `${m[2]}-${MONTHS[m[1].slice(0, 3)]}`;
  m = /^(\d{1,2})[/-](\d{4})$/.exec(v);
  if (m) return `${m[2]}-${m[1].padStart(2, "0")}`;
  m = /^(\d{4})[/-](\d{1,2})$/.exec(v);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}`;
  m = /(\d{4})/.exec(v);
  return m ? m[1] : s.trim();
}

/** Pulls a date range out of a line; returns the line without it. */
function takeDates(line: string) {
  const r = RANGE.exec(line);
  if (r) {
    const endRaw = r[2].toLowerCase();
    const current = /present|current|now|today|ongoing|date/.test(endRaw);
    return {
      rest: clean(line.replace(r[0], " ")),
      start: normDate(r[1]),
      end: current ? "" : normDate(r[2]),
      current,
      found: true,
    };
  }
  const s = SINGLE.exec(line);
  if (s && line.replace(s[0], "").trim().length < line.trim().length) {
    return { rest: clean(line.replace(s[0], " ")), start: "", end: normDate(s[1]), current: false, found: true };
  }
  return { rest: line, start: "", end: "", current: false, found: false };
}

const clean = (s: string) =>
  s
    .replace(/\(\s*[,–—-]?\s*\)|\[\s*\]/g, " ")
    .replace(/\s*[|•·,–—-]\s*$/g, "")
    .replace(/^\s*[|•·,–—-]\s*/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const isBullet = (l: string) => BULLET.test(l);
const unbullet = (l: string) => l.replace(BULLET, "").trim();

/** Splits "Title at Company", "Title | Company", "Title, Company" etc. */
function splitPair(s: string): [string, string] {
  const parts = s.split(/\s+(?:at|@)\s+|\s*[|•·]\s*|\s+[–—-]\s+|\s{3,}/i).map((x) => x.trim()).filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts.slice(1).join(", ")];
  const c = s.split(/,\s+/);
  if (c.length === 2 && c[0].length < 60) return [c[0], c[1]];
  return [s, ""];
}

type Entry = { head: string[]; body: string[]; start: string; end: string; current: boolean; dated: boolean };

/** Groups lines of an experience/education section into entries. */
function entries(lines: string[]): Entry[] {
  const out: Entry[] = [];
  let cur: Entry | null = null;
  let last: Entry | null = null;
  const fresh = (): Entry => ({ head: [], body: [], start: "", end: "", current: false, dated: false });
  // Bullet points whose "•" was drawn as a graphic (common in PDFs) arrive as plain sentences.
  const sentenceLike = (l: string, i: number) => {
    const t = l.trim();
    if (/\s[—–|·•]\s|\s(at|@)\s/i.test(t)) return false; // "Title — Employer" style header
    const next = lines.slice(i + 1).find((x) => x.trim());
    if (next && takeDates(next).found && next.trim().length < 40) return false; // a header followed by its dates
    return t.split(/\s+/).length >= 5 || t.length > 45 || /[.;]$/.test(t);
  };
  for (const [i, raw] of lines.entries()) {
    if (!raw.trim()) {
      if (cur && (cur.body.length || cur.dated)) cur = null; // blank line after content ends an entry
      continue;
    }
    if (!cur && last && last.dated && !isBullet(raw) && !takeDates(raw).found && sentenceLike(raw, i)) {
      last.body.push(raw.trim());
      continue;
    }
    if (isBullet(raw)) {
      if (!cur && last) cur = last; // bullets after a blank line still belong to the entry above
      if (!cur) out.push((cur = fresh()));
      cur.body.push(unbullet(raw));
      last = cur;
      continue;
    }
    const d = takeDates(raw);
    const startsNew =
      !cur ||
      cur.body.length > 0 ||
      (d.found && cur.dated) ||
      (!d.found && cur.head.length >= 3);
    // A long sentence after a header is description text, not a new entry.
    const looksLikeSentence = raw.length > 90 || /[.;]$/.test(raw.trim());
    if (cur && looksLikeSentence && !d.found && cur.head.length > 0) {
      cur.body.push(raw.trim());
      continue;
    }
    if (startsNew) out.push((cur = fresh()));
    last = cur;
    if (d.found && !cur!.dated) {
      cur!.dated = true;
      cur!.start = d.start;
      cur!.end = d.end;
      cur!.current = d.current;
      if (d.rest) cur!.head.push(d.rest);
    } else cur!.head.push(raw.trim());
  }
  return out.filter((e) => e.head.length || e.body.length);
}

function parseExperience(lines: string[]) {
  return entries(lines).map((e) => {
    const [title, firstCompany] = splitPair(e.head[0] ?? "");
    let company = firstCompany;
    let location = "";
    if (!company && e.head[1]) [company, location] = splitPair(e.head[1]);
    else if (e.head[1]) location = e.head[1];
    const extra = e.head.slice(2);
    return {
      id: uid(),
      jobTitle: title,
      company,
      location: location.length < 40 ? location : "",
      startDate: e.start,
      endDate: e.end,
      current: e.current,
      description: [...(location.length >= 40 ? [location] : []), ...extra, ...e.body].join("\n"),
    };
  });
}

function parseEducation(lines: string[]) {
  return entries(lines).map((e) => {
    let [degree, school] = splitPair(e.head[0] ?? "");
    let location = "";
    if (!school && e.head[1]) [school, location] = splitPair(e.head[1]);
    else if (e.head[1]) location = e.head[1];
    // Put the institution second if the first line looks like one.
    if (/universit|college|school|institut|academy|polytechnic/i.test(degree) && school && !/universit|college|school|institut/i.test(school))
      [degree, school] = [school, degree];
    return {
      id: uid(),
      degree,
      school,
      location: location.length < 40 ? location : "",
      startDate: e.start,
      endDate: e.end,
      description: [...(location.length >= 40 ? [location] : []), ...e.head.slice(2), ...e.body].join("\n"),
    };
  });
}

function splitList(lines: string[]) {
  return lines
    .flatMap((l) => {
      const t = unbullet(l);
      const afterColon = /^[^:]{2,30}:\s*(.+)$/.exec(t);
      return (afterColon ? afterColon[1] : t).split(/\s*[,;|•·]\s*|\s{3,}/);
    })
    .map((s) => s.replace(/[.]$/, "").trim())
    .filter((s) => s && s.length < 60);
}

const LEVEL_WORDS: [RegExp, number][] = [
  [/expert|advanced|excellent|proficient|fluent|native/i, 5],
  [/good|strong|upper|very good/i, 4],
  [/intermediate|working|conversational/i, 3],
  [/basic|beginner|elementary|limited|novice/i, 2],
];

function parseSkills(lines: string[]) {
  const seen = new Set<string>();
  return splitList(lines)
    .map((raw) => {
      let level = 4;
      for (const [re, n] of LEVEL_WORDS) if (re.test(raw)) { level = n; break; }
      const name = raw.replace(/\s*[(\-–:]\s*(expert|advanced|excellent|proficient|good|strong|intermediate|basic|beginner|\d\/\d)\)?\s*$/i, "").trim();
      return { id: uid(), name, level };
    })
    .filter((s) => s.name && !seen.has(s.name.toLowerCase()) && seen.add(s.name.toLowerCase()));
}

function parseLanguages(lines: string[]) {
  return splitList(lines).map((s) => {
    const m = /^(.+?)\s*[(\-–:]\s*([^)]+)\)?$/.exec(s);
    return { id: uid(), name: (m ? m[1] : s).trim(), level: (m ? m[2] : "").trim() };
  });
}

function parseCerts(lines: string[]) {
  return lines
    .filter((l) => l.trim())
    .map((l) => {
      const d = takeDates(unbullet(l));
      const [name, issuer] = splitPair(d.rest);
      return { id: uid(), name, issuer, date: d.end || d.start };
    })
    .filter((c) => c.name);
}

function parseProjects(lines: string[]) {
  return entries(lines).map((e) => {
    const head = e.head[0] ?? e.body.shift() ?? "";
    const link = URL_RE.exec(head)?.[0] ?? "";
    const [name, rest] = splitPair(link ? head.replace(link, "") : head);
    return { id: uid(), name: clean(name), link, description: [rest, ...e.head.slice(1), ...e.body].filter(Boolean).join("\n") };
  });
}

function parseReferences(lines: string[]) {
  const text = lines.join("\n");
  if (/available (up)?on request/i.test(text)) return [];
  const blocks: string[][] = [[]];
  for (const l of lines) {
    if (!l.trim()) { if (blocks[blocks.length - 1].length) blocks.push([]); continue; }
    blocks[blocks.length - 1].push(unbullet(l));
  }
  return blocks
    .filter((b) => b.length)
    .map((b) => {
      const contact = b.filter((l) => EMAIL.test(l) || PHONE.test(l)).join(", ");
      const rest = b.filter((l) => !(EMAIL.test(l) || PHONE.test(l)));
      const [position, company] = splitPair(rest[1] ?? "");
      return { id: uid(), name: rest[0] ?? "", position, company: company || rest[2] || "", contact };
    });
}

export function heuristicParse(text: string): ResumeData {
  const d = emptyResume();
  const lines = text.split("\n").map((l) => l.replace(/\s+$/, ""));

  // Contact details anywhere in the document.
  const all = lines.join("\n");
  d.personal.email = EMAIL.exec(all)?.[0] ?? "";
  d.personal.linkedin = (LINKEDIN.exec(all)?.[0] ?? "").replace(/^https?:\/\/(www\.)?/, "");
  d.personal.github = (GITHUB.exec(all)?.[0] ?? "").replace(/^https?:\/\//, "");
  const phone = lines.map((l) => PHONE.exec(l)?.[1]).find((p) => p && p.replace(/\D/g, "").length >= 9 && !RANGE.test(p));
  d.personal.phone = phone?.trim() ?? "";

  // Split into sections.
  const sections: Record<SectionKey, string[]> & { header: string[] } = {
    header: [], summary: [], experience: [], education: [], skills: [], languages: [],
    certifications: [], projects: [], references: [], interests: [], other: [],
  };
  let current: SectionKey | "header" = "header";
  for (const l of lines) {
    const h = headingOf(l);
    if (h) { current = h; continue; }
    // Unrecognised ALL-CAPS headings start an "other" section once we are past the header.
    if (current !== "header" && /^[A-Z][A-Z &/]{3,30}$/.test(l.trim()) && !EMAIL.test(l)) { current = "other"; continue; }
    sections[current].push(l);
  }

  // Header: name, job title, location, website.
  const contactLike = (l: string) => EMAIL.test(l) || LINKEDIN.test(l) || GITHUB.test(l) || (PHONE.test(l) && l.replace(/\D/g, "").length >= 9);
  const headerLines = sections.header.map((l) => l.trim()).filter(Boolean);
  const nameLine = headerLines.find((l) => !contactLike(l) && /^[\p{L}][\p{L}'’. -]{1,50}$/u.test(l) && l.split(/\s+/).length <= 5);
  d.personal.fullName = nameLine ? titleCase(nameLine) : "";
  const afterName = headerLines.slice(nameLine ? headerLines.indexOf(nameLine) + 1 : 0);
  const title = afterName.find((l) => !contactLike(l) && l.length < 70 && !/\d{3,}/.test(l) && !/,\s*\w+$/.test(l) && l.split(/\s+/).length <= 8);
  d.personal.jobTitle = title ?? "";

  // Location / website from contact lines split by separators.
  const bits = headerLines.filter((l) => l !== nameLine && l !== title).flatMap((l) => l.split(/\s*[|•·]\s*|\s{3,}/));
  for (const b of bits) {
    const t = b.replace(/^(email|e-mail|phone|tel|mobile|address|location|website|web)\s*[:.]\s*/i, "").trim();
    if (!t || EMAIL.test(t) || LINKEDIN.test(t) || GITHUB.test(t)) continue;
    if (PHONE.test(t) && t.replace(/\D/g, "").length >= 9) continue;
    if (!d.personal.website && URL_RE.test(t) && !/\s/.test(t)) { d.personal.website = t.replace(/^https?:\/\/(www\.)?/, ""); continue; }
    if (!d.personal.location && /^[\p{L} .'-]+,\s*[\p{L} .'-]+$/u.test(t) && t.length < 50) d.personal.location = t;
  }
  // Long header lines that aren't contact info are usually the profile paragraph.
  const headerProse = afterName.filter((l) => l !== title && l.length > 80 && !contactLike(l));

  const para = (ls: string[]) => ls.map((l) => (isBullet(l) ? unbullet(l) : l.trim())).filter(Boolean).join(" ");
  d.summary = para([...headerProse, ...sections.summary]);
  d.experience = parseExperience(sections.experience);
  d.education = parseEducation(sections.education);
  d.skills = parseSkills(sections.skills);
  d.languages = parseLanguages(sections.languages);
  d.certifications = parseCerts(sections.certifications);
  d.projects = parseProjects(sections.projects);
  d.references = parseReferences(sections.references);
  d.interests = splitList(sections.interests).join(", ");

  // Degrees listed under "Training"/"Courses" belong in Education.
  const DEGREE = /\b(b\.?sc|b\.?a|b\.?ed|m\.?sc|m\.?a|mba|ph\.?d|bachelor|master|doctorate|diploma|degree|hnd|wassce|waec|ssce|a-levels?|o-levels?|gcse|associate)\b/i;
  if (!d.education.length) {
    const keep = [];
    for (const c of d.certifications) {
      if (DEGREE.test(c.name)) {
        const [degree, school] = c.issuer ? [c.name, c.issuer] : splitPair(c.name);
        d.education.push({ id: uid(), degree, school, location: "", startDate: "", endDate: c.date, description: "" });
      } else keep.push(c);
    }
    d.certifications = keep;
  }

  // Keep anything we couldn't classify so nothing from the upload is lost.
  const other = sections.other.map((l) => l.trim()).filter(Boolean);
  if (other.length) d.projects.push({ id: uid(), name: "Additional information", link: "", description: other.map(unbullet).join("\n") });

  // If nothing was recognised at all, put the whole text in the profile so the user can cut it up.
  const found = d.experience.length + d.education.length + d.skills.length;
  if (!found && !d.summary) d.summary = lines.filter((l) => l.trim() && l.trim() !== nameLine).join("\n");

  return d;
}

function titleCase(s: string) {
  return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase()) : s;
}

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
