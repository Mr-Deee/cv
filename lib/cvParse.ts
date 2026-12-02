// Offline CV parser: turns the plain text of an uploaded CV into the editor's sections.
//
// Built around how real CVs are laid out:
//  - section labels in a left column ("PROFESSIONAL   IT AUDIT OFFICER | 2023-Present"), labels over two lines
//  - "Title | Company", "Company | Title", "Title at Company", title and company on separate lines
//  - dates anywhere on the header lines ("Dec 2025 - To Date", "2019-2022", own line)
//  - bullet points with or without "•", wrapped over several lines
//  - certificates with the year on the name line and the issuer on the next
//  - referees listed side by side
import { emptyResume, uid, type CustomSection, type ResumeData } from "./types";

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

type SectionKey =
  | "summary" | "experience" | "education" | "skills" | "languages" | "certifications"
  | "projects" | "references" | "interests" | "contact" | "other";

const HEADINGS: [SectionKey, RegExp][] = [
  ["summary", /^((professional|personal|career|executive)\s+)?(summary|profile|about( me)?|objective|career objective|overview|introduction|personal statement|statement)$/],
  ["experience", /^((professional|work|relevant|employment|career|job|working|industry)\s+)?(experience|experiences|history|employment|work history|employment history|career history|employment record)( history)?$|^volunteer(ing)?( (experience|work))?$|^internships?( experience)?$|^leadership( experience)?$/],
  ["education", /^(education|educational background|education background|academic (background|qualifications?|history|profile)|educational qualifications?|qualifications|education (and|&) (training|qualifications|certifications?))$/],
  ["skills", /^((key|core|technical|professional|relevant|soft|hard|it|computer|transferable)\s+)?(skills|competencies|competences|expertise|abilities|technologies|tools|strengths|capabilities|proficiencies)( (and|&) (abilities|tools|technologies|expertise|competencies|qualities|strengths))?$|^skills summary$|^areas of expertise$|^what i (bring|offer)$|^skill ?set$/],
  ["languages", /^languages?( (skills|spoken|proficiency))?$/],
  ["certifications", /^((professional|relevant)\s+)?(certifications?|certificates?|licen[sc]es?( (and|&) certifications?)?|courses|training|trainings|awards?|honou?rs( (and|&) awards)?|achievements|accomplishments|awards (and|&) (achievements|honou?rs)|certifications? (and|&) (training|courses|licen[sc]es)|professional qualifications?|professional development)$/],
  ["projects", /^((key|selected|personal|academic|notable)\s+)?projects$|^publications$|^portfolio$|^research$/],
  ["references", /^(references?|referees?|refrees?|referes?|refferees?|referances?|reference persons?|referees? details?)$/],
  ["interests", /^(interests|hobbies|hobbies (and|&) interests|personal interests|activities|extra-?curricular activities)$/],
  ["contact", /^(contacts?|contact (details|information|info)|personal (details|information|data|info)|bio ?data|details)$/],
  ["other", /^(memberships?|affiliations?|professional (memberships?|bodies|affiliations)|associations|additional information|other information|declaration|conferences|seminars|workshops|seminars (and|&) workshops|volunteer roles|community service|extra information)$/],
];

const cleanHeading = (line: string) => line.replace(/^[#*_\s]+|[*_:\s]+$/g, "").replace(/\s+/g, " ").trim();

function headingOf(line: string): SectionKey | null {
  const t = cleanHeading(line);
  if (!t || t.length > 50) return null;
  const k = t.toLowerCase().replace(/[’']/g, "");
  for (const [key, re] of HEADINGS) if (re.test(k)) return key;
  return null;
}

const JOB_WORDS =
  /\b(officer|manager|engineer|developer|analyst|auditor|assistant|administrator|admin|consultant|specialist|coordinator|co-ordinator|director|executive|lead|head|intern|internship|trainee|teacher|lecturer|tutor|nurse|doctor|physician|accountant|clerk|cashier|teller|secretary|receptionist|designer|architect|technician|supervisor|associate|representative|rep|agent|advisor|adviser|attendant|driver|chef|cook|president|ceo|cto|cfo|coo|founder|co-founder|owner|volunteer|national service|service personnel|researcher|scientist|programmer|tester|operator|controller|inspector|instructor|trainer|facilitator|planner|marketer|banker|economist|lawyer|attorney|pharmacist|midwife|editor|writer|journalist|photographer|fellow|apprentice|mentor|steward|ambassador|treasurer|chairman|chairperson|organi[sz]er|graduate|staff|personnel|worker|expert|strategist|underwriter|surveyor|librarian|counsel(l)?or|therapist|caregiver|sales|support|partner|member|student|educator|headmaster|principal|bursar|storekeeper|procurement|marketing|hr|human resources|hod|head of department|dean|registrar|provost|vice[- ]chancellor|rector|chief|deputy|professor|prof|pastor|reverend|rev|commissioner|ceo|md|gm|general manager|managing director|cio|ciso|vp|vice president)\b/i;
const ORG_WORDS =
  /\b(bank|ltd|limited|inc|plc|llc|llp|company|co\.|group|school|college|universit(y|ies)|ministry|hospital|clinic|agency|services|consult(ing|ancy|ants)?|tech|technologies|solutions|foundation|council|authority|corporation|corp|enterprises?|partners|associates|institute|academy|ngo|church|assembly|directorate|department|commission|board|centre|center|firm|international|global|telecom|insurance|capital|holdings|industries|media|studios?|labs?|systems|networks?|xperiences?|gh|ghana|africa|nigeria|kenya|polytechnic|secretariat|unit|office|organi[sz]ation|association|society|trust|fund|project|programme|program|hotel|restaurant|pharmacy|store|shop|mall|market|farms?|mines?|mining|energy|oil|gas|motors|logistics|airways|airlines|police|army|forces|service|gov(ernmen)?t|district|municipal|metropolitan|region(al)?)\b/i;
export const DEGREE_WORDS =
  /\b(b\.?\s?sc|b\.?\s?a|b\.?\s?ed|b\.?\s?eng|b\.?\s?com|b\.?\s?tech|m\.?\s?sc|m\.?\s?a|m\.?\s?phil|mba|ph\.?\s?d|bachelor|bachelors|master|masters|doctorate|diploma|degree|certificate|hnd|nd|wassce|waec|ssce|bece|gce|a-?levels?|o-?levels?|gcse|associate|general (arts|science)|business|home economics|visual arts|honou?rs|llb|mbchb|md)\b/i;
export const SCHOOL_WORDS = /\b(universit(y|ies)|college|school|institut(e|ion)|academy|polytechnic|seminary|shs|high school|secondary|campus|faculty)\b/i;

export const isJob = (s: string) => JOB_WORDS.test(s);
export const isOrg = (s: string) => ORG_WORDS.test(s);

// ---------------------------------------------------------------------------
// Contact patterns & dates
// ---------------------------------------------------------------------------

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE = /(\+?\d[\d\s().-]{7,}\d)/;
const LINKEDIN = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/[^\s|,]+/i;
const GITHUB = /(?:https?:\/\/)?github\.com\/[^\s|,]+/i;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|dev|me|co|app|site|info|tech|xyz|ai|[a-z]{2})(?:\/[^\s|,]*)?/i;
const BULLET = /^\s*([•●▪■◦○·‣⁃∙*\-–—>➢➤✓✔❖◆◇►▶➔→]|\d+[.)]|[a-z][.)](?=\s))\s*/;
const isPhoneLine = (l: string) => PHONE.test(l) && (PHONE.exec(l)?.[1] ?? "").replace(/\D/g, "").length >= 9;
const contactLike = (l: string) => EMAIL.test(l) || LINKEDIN.test(l) || GITHUB.test(l) || (isPhoneLine(l) && !RANGE.test(l));

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};
const MONTH_RE = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const YEAR = "(?:19|20)\\d{2}";
const ONE_DATE = `(?:${MONTH_RE}\\s*,?\\s*${YEAR}|\\d{1,2}[/.-]${YEAR}|${YEAR}[/.-]\\d{1,2}(?!\\d)|${YEAR})`;
const NOW = "(?:to\\s*date|till\\s*date|until\\s*(?:date|now)|up\\s*to\\s*date|present|current(?:ly)?|now|today|ongoing|date)";
const RANGE = new RegExp(`(?<![\\d:/.])(${ONE_DATE})\\s*(?:-|–|—|to|until|till|through)\\s*(${ONE_DATE}|${NOW})(?![\\d:/])`, "i");
const SINCE = new RegExp(`\\b(?:since|from)\\s+(${ONE_DATE})`, "i");
const SINGLE_G = new RegExp(`(?<![\\d:/.\\w-])(${MONTH_RE}\\s*,?\\s*${YEAR}|\\d{1,2}[/.-]${YEAR}|${YEAR})(?![\\d:/\\w])`, "gi");

export function normDate(s: string): string {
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

type Dates = { rest: string; start: string; end: string; current: boolean; found: boolean };

/** Pulls dates out of a line ("Jan 2020 – To Date", "2019-2022", "| 2023"); returns the line without them. */
function takeDates(line: string): Dates {
  const r = RANGE.exec(line);
  if (r) {
    const current = new RegExp(`^${NOW}$`, "i").test(r[2].trim());
    return { rest: tidy(line.replace(r[0], " ")), start: normDate(r[1]), end: current ? "" : normDate(r[2]), current, found: true };
  }
  const since = SINCE.exec(line);
  if (since) return { rest: tidy(line.replace(since[0], " ")), start: normDate(since[1]), end: "", current: true, found: true };
  // A single date: use the last one on the line (the first may be part of a name, e.g. "ISO 27001:2022").
  const all = [...line.matchAll(SINGLE_G)];
  const s = all[all.length - 1];
  if (s) return { rest: tidy(line.slice(0, s.index) + " " + line.slice(s.index! + s[0].length)), start: "", end: normDate(s[1]), current: false, found: true };
  return { rest: line, start: "", end: "", current: false, found: false };
}

/** Removes leftover separators and empty brackets after taking parts out of a line. */
const tidy = (s: string) =>
  s
    .replace(/\(\s*[,–—-]?\s*\)|\[\s*\]/g, " ")
    .replace(/[\s|•·,–—:-]+$/g, "")
    .replace(/^[\s|•·,–—:-]+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const isBullet = (l: string) => BULLET.test(l) && !/^\s*-?\d{4}/.test(l) && !/^\s*\d+[.)]\d/.test(l);
const unbullet = (l: string) => l.replace(BULLET, "").trim();
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);
const capsRatio = (s: string) => {
  const w = words(s).filter((x) => /\p{L}/u.test(x));
  if (!w.length) return 0;
  return w.filter((x) => /^[\p{Lu}(&]/u.test(x) || /^(of|and|&|the|for|in|at|de|du|la|le|da)$/i.test(x)).length / w.length;
};
const isAllCaps = (s: string) => /\p{L}/u.test(s) && s === s.toUpperCase() && /[A-Z]{2}/.test(s);

/** Splits a header line into its parts: "Title | Company", "Title at Company", "Title — Company", big gaps. */
function cells(s: string): string[] {
  return s
    .split(/\s*\|\s*|\s{3,}|\s+[–—]\s+|\s+-\s+|\s+@\s+|\s+at\s+(?=[\p{L}\d])|\s*[•·]\s*/u)
    .map((x) => tidy(x))
    .filter(Boolean);
}

/**
 * Like cells(), but also splits at a comma when the two sides are different kinds of thing:
 * "Staff Nurse, Korle Bu Hospital", "BSc Nursing, University of Ghana", "University of Ghana, Legon".
 * "Accra, Ghana" or "Group Head, Technology" stay together.
 */
function headCells(s: string): string[] {
  return cells(s).flatMap((c) => {
    const i = c.indexOf(", ");
    if (i < 0 || /\([^)]*,[^)]*\)/.test(c)) return [c];
    const left = c.slice(0, i).trim(), right = c.slice(i + 2).trim();
    const differ =
      (isJob(left) && !isJob(right) && (isOrg(right) || SCHOOL_WORDS.test(right))) ||
      (isOrg(left) && isJob(right) && !isOrg(right)) ||
      (DEGREE_WORDS.test(left) && SCHOOL_WORDS.test(right)) ||
      (SCHOOL_WORDS.test(left) && !SCHOOL_WORDS.test(right) && words(right).length <= 3) ||
      ((isOrg(left) || SCHOOL_WORDS.test(left)) && words(right).length <= 3 && !isJob(right) && !isOrg(right));
    return differ ? [left, ...headCells(right)] : [c];
  });
}

// ---------------------------------------------------------------------------
// Step 1: lines — strip icons, split label-column headings off their content, join two-line labels
// ---------------------------------------------------------------------------

const ICONS = /^[\s\u2600-\u27BF\uE000-\uF8FF\u{1F300}-\u{1FAFF}✉☎⌂◎📞📧📍🌐]+/u;

function prepareLines(text: string): string[] {
  const raw = text
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "   ")
    .split("\n")
    .map((l) => l.replace(/[\u00a0\u2007\u202f]/g, " ").replace(/\s+$/, "").replace(ICONS, (m) => (/\S/.test(m) ? " " : m)));

  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const line = raw[i];
    const t = line.trim();
    if (!t) { out.push(""); continue; }
    const parts = t.split(/\s{3,}/);
    const next = raw[i + 1]?.trim() ?? "";
    const nextFirst = /^([A-Z][A-Z&/]+)(?:\s+|$)/.exec(next)?.[1];

    // "PROFESSIONAL" + next line "EXPERIENCE ..." → one heading.
    const firstWord = parts[0];
    if (!headingOf(firstWord) && /^[A-Z][A-Z&/]+$/.test(firstWord) && nextFirst && headingOf(`${firstWord} ${nextFirst}`)) {
      out.push(`${firstWord} ${nextFirst}`);
      if (parts.length > 1) out.push(parts.slice(1).join("   "));
      raw[i + 1] = raw[i + 1].replace(new RegExp(`^\\s*${nextFirst}\\s*`), "");
      continue;
    }
    // "EXPERIENCE   OmniBsic Bank" → heading + content.
    if (parts.length > 1 && headingOf(parts[0])) {
      out.push(parts[0]);
      out.push(parts.slice(1).join("   "));
      continue;
    }
    // "EXPERIENCE OmniBsic Bank" (gap lost): capitalised heading word(s) followed by normal text.
    const m = /^([A-Z][A-Z&/ ]{3,40}?)\s+(?=[A-Z][a-z]|\d)(.+)$/.exec(t);
    if (m && headingOf(m[1]) && !isAllCaps(m[2])) {
      out.push(m[1]);
      out.push(m[2]);
      continue;
    }
    out.push(line);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Step 2: entries (jobs, schools, projects…) with their header lines, dates and bullet points
// ---------------------------------------------------------------------------

type Entry = { head: string[]; body: string[]; start: string; end: string; current: boolean; dated: boolean };

/** Does this (non-bullet) line read like part of a description rather than a title/company line? */
function isDescription(l: string): boolean {
  const t = l.trim();
  if (/^[\p{Ll}(]/u.test(t)) return true; // continues a wrapped sentence
  if (/\s\|\s|\|/.test(t) || isAllCaps(t)) return false;
  const n = words(t).length;
  if (/[.;!]$/.test(t) && n >= 4) return true;
  return n >= 6 && capsRatio(t) < 0.6;
}

/** Joins a wrapped line onto the previous bullet when it clearly continues it. */
function continues(prev: string, line: string): boolean {
  if (/[.!?;:]$/.test(prev)) return false;
  return /^[\p{Ll}(&]/u.test(line.trim()) || /(\b(and|or|of|the|to|for|in|with|a|an|on|by|from|as|that|which|including|such|into|across|within|per|via|at|its|their|our|this|these)|[,&/-])$/i.test(prev);
}

function entries(lines: string[]): Entry[] {
  const out: Entry[] = [];
  let cur: Entry | null = null;
  const fresh = (): Entry => ({ head: [], body: [], start: "", end: "", current: false, dated: false });
  const nextNonBlank = (i: number) => lines.slice(i + 1).find((x) => x.trim()) ?? "";

  /** In the middle of a description, is this line the start of the next entry? */
  const startsEntry = (l: string, i: number, d: Dates) => {
    const t = l.trim();
    if (d.found && (!d.rest || words(d.rest).length <= 14)) return true;
    if (/\s\|\s|\S\|\s|\s\|\S/.test(t)) return true;
    if (isAllCaps(t) && words(t).length <= 8) return true;
    if (capsRatio(t) >= 0.7 && words(t).length <= 8 && !/[.;]$/.test(t)) {
      const n = nextNonBlank(i);
      return takeDates(n).found || (capsRatio(n) >= 0.7 && words(n).length <= 8) || isJob(t) || isOrg(t);
    }
    return false;
  };

  const addBody = (e: Entry, text: string, bulleted: boolean) => {
    const prev = e.body[e.body.length - 1];
    if (prev !== undefined && !bulleted && continues(prev, text)) e.body[e.body.length - 1] = `${prev} ${text.trim()}`;
    else e.body.push(text.trim());
  };

  for (const [i, raw] of lines.entries()) {
    const t = raw.trim();
    if (!t) continue;
    if (isBullet(raw)) {
      if (!cur) out.push((cur = fresh()));
      addBody(cur, unbullet(raw), true);
      continue;
    }
    const d = takeDates(t);
    const dateOnly = d.found && d.rest.replace(/[^\p{L}\d]/gu, "").length <= 2;

    if (cur && cur.body.length) {
      // We are inside a description: carry on unless this line starts a new entry.
      if (!startsEntry(t, i, d)) { addBody(cur, t, false); continue; }
      out.push((cur = fresh()));
    } else if (cur && !dateOnly && !d.found && isDescription(t) && cur.head.length) {
      addBody(cur, t, false);
      continue;
    } else if (!cur || (d.found && cur.dated) || (cur.head.length >= 3 && !dateOnly)) {
      out.push((cur = fresh()));
    }

    if (d.found && !cur.dated) {
      cur.dated = true;
      cur.start = d.start;
      cur.end = d.end;
      cur.current = d.current;
      if (!dateOnly) cur.head.push(d.rest);
    } else cur.head.push(t);
  }
  return out.filter((e) => e.head.length || e.body.length);
}

/** Picks the job title, employer and location out of an entry's header lines. */
function roleParts(head: string[]): { title: string; org: string; location: string; extra: string[] } {
  const parts = head.flatMap(headCells);
  let title =
    parts.find((p) => /\b(national service|service personnel)\b/i.test(p)) ?? parts.find((p) => isJob(p) && !isOrg(p)) ?? parts.find((p) => isJob(p)) ?? "";
  let org = parts.find((p) => p !== title && isOrg(p)) ?? "";
  const rest = parts.filter((p) => p !== title && p !== org);
  if (!title) title = rest.shift() ?? "";
  if (!org) org = rest.shift() ?? "";
  // A short "City" or "City, Country" part is the location.
  const locIdx = rest.findIndex((p) => words(p).length <= 4 && !isJob(p) && capsRatio(p) >= 0.6 && !/\d/.test(p));
  const location = locIdx >= 0 ? rest.splice(locIdx, 1)[0] : "";
  return { title, org, location, extra: rest };
}

function parseExperience(lines: string[]) {
  return entries(lines).map((e) => {
    const { title, org, location, extra } = roleParts(e.head);
    return {
      id: uid(),
      jobTitle: title,
      company: org,
      location,
      startDate: e.start,
      endDate: e.end,
      current: e.current,
      description: [...extra, ...e.body].join("\n"),
    };
  });
}

function parseEducation(lines: string[]) {
  return entries(lines).map((e) => {
    const parts = e.head.flatMap(headCells);
    const school = parts.find((p) => SCHOOL_WORDS.test(p)) ?? "";
    let degree = parts.find((p) => p !== school && DEGREE_WORDS.test(p)) ?? "";
    const rest = parts.filter((p) => p !== school && p !== degree);
    if (!degree) degree = rest.shift() ?? "";
    const finalSchool = school || rest.shift() || "";
    const locIdx = rest.findIndex((p) => words(p).length <= 3 && capsRatio(p) >= 0.6 && !DEGREE_WORDS.test(p) && !/\d/.test(p) && !/class|honou?r|grade|division|distinction|merit|gpa|cgpa/i.test(p));
    const location = locIdx >= 0 ? rest.splice(locIdx, 1)[0] : "";
    return {
      id: uid(),
      degree,
      school: finalSchool,
      location,
      startDate: e.start,
      endDate: e.end,
      description: [...rest, ...e.body].join("\n"),
    };
  });
}

function parseProjects(lines: string[]) {
  return entries(lines).map((e) => {
    const head = e.head[0] ?? e.body.shift() ?? "";
    const link = URL_RE.exec(head)?.[0] ?? "";
    const [name, ...rest] = cells(link ? head.replace(link, "") : head);
    return { id: uid(), name: tidy(name ?? ""), link, description: [...rest, ...e.head.slice(1), ...e.body].filter(Boolean).join("\n") };
  });
}

// ---------------------------------------------------------------------------
// Step 3: lists, certificates, references
// ---------------------------------------------------------------------------

function splitList(lines: string[]) {
  return lines
    .flatMap((l) => {
      const t = unbullet(l);
      const afterColon = /^[^:]{2,30}:\s*(.+)$/.exec(t);
      return (afterColon ? afterColon[1] : t).split(/\s*[,;|•·]\s*|\s{3,}/);
    })
    .map((s) => s.replace(/[.]$/, "").trim())
    .filter((s) => s && s.length < 70);
}

const LEVEL_WORDS: [RegExp, number][] = [
  [/expert|advanced|excellent|proficient|fluent|native|mother tongue/i, 5],
  [/very good|good|strong|upper/i, 4],
  [/intermediate|working|conversational|fair/i, 3],
  [/basic|beginner|elementary|limited|novice/i, 2],
];

function parseSkills(lines: string[]) {
  const seen = new Set<string>();
  return splitList(lines)
    .map((raw) => {
      let level = 4;
      for (const [re, n] of LEVEL_WORDS) if (re.test(raw)) { level = n; break; }
      const name = raw.replace(/\s*[(\-–—:]\s*(expert|advanced|excellent|proficient|very good|good|strong|intermediate|fair|basic|beginner|\d\/\d)\)?\s*$/i, "").trim();
      return { id: uid(), name, level };
    })
    .filter((s) => s.name && !seen.has(s.name.toLowerCase()) && seen.add(s.name.toLowerCase()));
}

function parseLanguages(lines: string[]) {
  return splitList(lines).map((s) => {
    const m = /^(.+?)\s*[(\-–—:|]\s*([^)]+)\)?$/.exec(s);
    return { id: uid(), name: (m ? m[1] : s).trim(), level: (m ? m[2] : "").trim() };
  });
}

/** "Name | 2023" then "Issuer" on the next line; "Name (Issuer)"; "Name – Issuer, 2023"; one per bullet. */
function parseCerts(lines: string[]) {
  type Cert = { id: string; name: string; issuer: string; date: string; start?: string };
  const out: Cert[] = [];
  let open: Cert | null = null;
  for (const raw of lines) {
    const t = raw.trim();
    if (!t) { open = null; continue; }
    const bullet = isBullet(raw);
    const d = takeDates(bullet ? unbullet(raw) : t);
    const text = d.found ? d.rest : bullet ? unbullet(raw) : t;
    // A line without a year right after a certificate name is its issuer.
    if (open && !open.issuer && !bullet && !d.found && words(text).length <= 8 && !/certif|diploma|course/i.test(text)) {
      open.issuer = text;
      continue;
    }
    if (open && !bullet && !d.found && open.name && continues(open.name, text)) {
      open.name = `${open.name} ${text}`;
      continue;
    }
    const parts = cells(text);
    let name = parts[0] ?? text;
    let issuer = parts.slice(1).join(", ");
    const paren = /^(.*\S)\s*\(([^()]{2,30})\)$/.exec(name);
    if (!issuer && paren && !/\d{4}/.test(paren[2])) { name = paren[1]; issuer = paren[2]; }
    out.push((open = { id: uid(), name, issuer, date: d.end || d.start, start: d.end ? d.start : "" }));
  }
  return out.filter((c) => c.name);
}

/** Referees: blocks separated by blank lines, side-by-side columns split apart; position vs company by meaning. */
function parseReferences(lines: string[]): { refs: { id: string; name: string; position: string; company: string; contact: string }[]; orphanDates: Dates[] } {
  const orphanDates: Dates[] = [];
  if (/available (up)?on request|on request/i.test(lines.join(" "))) return { refs: [], orphanDates };
  let blocks: string[][] = [[]];
  for (const l of lines) {
    const t = unbullet(l);
    if (!t) { if (blocks[blocks.length - 1].length) blocks.push([]); continue; }
    const d = takeDates(t);
    if (d.found && !d.rest) { orphanDates.push(d); continue; } // a stray date (belongs to another section)
    blocks[blocks.length - 1].push(t);
  }
  blocks = blocks.filter((b) => b.length);

  // Side by side: most lines of the block split into the same number of columns.
  const expanded: string[][] = [];
  for (const b of blocks) {
    const split = b.map((l) => l.split(/\s{3,}/).map((x) => x.trim()).filter(Boolean));
    const n = Math.max(...split.map((s) => s.length));
    if (n >= 2 && split.filter((s) => s.length === n).length >= Math.max(2, b.length * 0.6)) {
      for (let c = 0; c < n; c++) expanded.push(split.map((s) => s[c]).filter((x): x is string => !!x));
    } else expanded.push(b);
  }

  // One referee per block; if a block has two names (no blank line between referees), split before each name.
  const people: string[][] = [];
  for (const b of expanded) {
    let cur: string[] = [];
    for (const l of b) {
      const looksLikeName = !contactLike(l) && words(l).length <= 4 && capsRatio(l) === 1 && !isJob(l) && !isOrg(l) && !/\d/.test(l);
      if (looksLikeName && cur.some((x) => contactLike(x))) { people.push(cur); cur = []; }
      cur.push(l);
    }
    if (cur.length) people.push(cur);
  }

  const refs = people.map((b) => {
    const strip = (l: string) => l.replace(/^(name|tel|telephone|phone|mobile|email|e-mail|position|title|company|organi[sz]ation|address)\s*[:.-]\s*/i, "").trim();
    const contact = b.filter(contactLike).map(strip).join(", ");
    const rest = b.filter((l) => !contactLike(l)).map(strip);
    const name = rest.shift() ?? "";
    const parts = rest.flatMap((l) => (/,/.test(l) && isJob(l) ? [l] : cells(l)));
    const position = parts.find((p) => isJob(p) && !isOrg(p)) ?? parts.find((p) => isJob(p)) ?? "";
    const company = parts.find((p) => p !== position && isOrg(p)) ?? parts.find((p) => p !== position) ?? "";
    // Whatever isn't the organisation is the position (e.g. "HOD, College of Education").
    return { id: uid(), name, position: position || parts.find((p) => p !== company) || "", company, contact };
  });
  return { refs: refs.filter((r) => r.name || r.contact), orphanDates };
}

function titleCase(s: string) {
  return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (m) => m.toUpperCase()) : s;
}

// ---------------------------------------------------------------------------
// Putting it together
// ---------------------------------------------------------------------------

export function heuristicParse(text: string): ResumeData {
  const d = emptyResume();
  const lines = prepareLines(text);

  // Contact details anywhere in the document.
  const all = lines.join("\n");
  d.personal.email = EMAIL.exec(all)?.[0] ?? "";
  d.personal.linkedin = (LINKEDIN.exec(all)?.[0] ?? "").replace(/^https?:\/\/(www\.)?/, "");
  d.personal.github = (GITHUB.exec(all)?.[0] ?? "").replace(/^https?:\/\//, "");
  d.personal.phone = (lines.map((l) => PHONE.exec(l)?.[1]).find((p) => p && p.replace(/\D/g, "").length >= 9 && !RANGE.test(p)) ?? "").trim();

  // Split into sections; unknown headings ("Memberships"…) become custom sections.
  const sections: Record<Exclude<SectionKey, "other">, string[]> & { header: string[] } = {
    header: [], summary: [], experience: [], education: [], skills: [], languages: [],
    certifications: [], projects: [], references: [], interests: [], contact: [],
  };
  const others: { title: string; lines: string[] }[] = [];
  let current: Exclude<SectionKey, "other"> | "header" | "other" = "header";
  for (const l of lines) {
    const h = headingOf(l);
    if (h === "other") { others.push({ title: titleCase(cleanHeading(l)), lines: [] }); current = "other"; continue; }
    if (h) { current = h; continue; }
    if (current === "other") others[others.length - 1].lines.push(l);
    else sections[current].push(l);
  }

  // Header: name (possibly over two lines, or sharing a line with the job title), title, location, website.
  const headerCells = sections.header.flatMap((l) => (l.trim() ? l.trim().split(/\s{3,}/).map((x) => x.trim()) : []));
  const nameRe = /^[\p{L}][\p{L}'’. -]{1,60}$/u;
  let nameIdx = headerCells.findIndex((c) => !contactLike(c) && nameRe.test(c) && words(c).length >= 1 && words(c).length <= 5 && !isJob(c) && !headingOf(c));
  let name = nameIdx >= 0 ? headerCells[nameIdx] : "";
  let title = "";
  if (nameIdx < 0) {
    // "DANIEL AMANOTEY NARTERH IT AUDIT OFFICER": split where the job title starts.
    const first = headerCells.find((c) => !contactLike(c) && nameRe.test(c));
    if (first) {
      const w = words(first);
      for (let k = 2; k <= Math.min(5, w.length - 1); k++) {
        if (isJob(w.slice(k).join(" ")) && !isJob(w.slice(0, k).join(" "))) { name = w.slice(0, k).join(" "); title = w.slice(k).join(" "); break; }
      }
      nameIdx = headerCells.indexOf(first);
    }
  } else {
    // Surname on its own line in the same style ("NAA ASHELEY" / "ARMAH-ASHITTEY").
    const nxt = headerCells[nameIdx + 1];
    if (nxt && nameRe.test(nxt) && words(nxt).length <= 3 && !isJob(nxt) && !contactLike(nxt) && isAllCaps(nxt) === isAllCaps(name) && words(name).length + words(nxt).length <= 5) {
      name = `${name} ${nxt}`;
      nameIdx++;
    }
  }
  d.personal.fullName = titleCase(name.replace(/\s+/g, " "));
  const afterName = headerCells.slice(nameIdx + 1);
  if (!title) title = afterName.find((c) => !contactLike(c) && c.length < 70 && !/\d{3,}/.test(c) && words(c).length <= 8 && !/[.]$/.test(c)) ?? "";
  d.personal.jobTitle = title;

  // Location / website, from the header and a "Contact"/"Personal details" section.
  const bits = [...headerCells.filter((c) => c !== name && c !== title), ...sections.contact].flatMap((l) => l.split(/\s*[|•·]\s*|\s{3,}/));
  for (const b of bits) {
    const labelled = /^(address|location|residence|residential address|city|lives in)\s*[:.-]\s*(.+)$/i.exec(b.trim());
    const t = b.replace(/^(email|e-mail|phone|tel|telephone|mobile|cell|address|location|website|web|portfolio)\s*[:.-]\s*/i, "").trim();
    if (!t || EMAIL.test(t) || LINKEDIN.test(t) || GITHUB.test(t) || isPhoneLine(t)) continue;
    if (!d.personal.website && URL_RE.test(t) && !/\s/.test(t)) { d.personal.website = t.replace(/^https?:\/\/(www\.)?/, ""); continue; }
    if (!d.personal.location && (labelled || (/^[\p{L} .'-]+,\s*[\p{L} .'-]+$/u.test(t) && t.length < 50))) d.personal.location = labelled ? labelled[2].trim() : t;
  }
  const headerProse = afterName.filter((c) => c !== title && c.length > 80 && !contactLike(c));

  const para = (ls: string[]) => ls.map((l) => (isBullet(l) ? unbullet(l) : l.trim())).filter(Boolean).join(" ");
  d.summary = para([...headerProse, ...sections.summary]);
  d.experience = parseExperience(sections.experience);
  d.education = parseEducation(sections.education);
  d.skills = parseSkills(sections.skills);
  d.languages = parseLanguages(sections.languages);
  const certs = parseCerts(sections.certifications);
  d.certifications = certs.map((c) => ({ id: c.id, name: c.name, issuer: c.issuer, date: c.date }));
  d.projects = parseProjects(sections.projects);
  const { refs, orphanDates } = parseReferences(sections.references);
  d.references = refs;
  d.interests = splitList(sections.interests).join(", ");

  // Stray dates (e.g. a date placed beside the education entry in a Word table) go to the first entry missing one.
  for (const od of orphanDates) {
    const target = d.education.find((e) => !e.startDate && !e.endDate) ?? d.experience.find((e) => !e.startDate && !e.endDate);
    if (!target) break;
    target.startDate = od.start;
    target.endDate = od.end;
    if ("current" in target) target.current = od.current;
  }

  // Degrees listed under "Training"/"Courses" belong in Education.
  if (!d.education.length) {
    const keep = [];
    for (const [i, c] of d.certifications.entries()) {
      if (DEGREE_WORDS.test(c.name) && !/certif/i.test(c.name)) {
        const [degree, school = c.issuer, ...more] = headCells(c.name);
        d.education.push({ id: uid(), degree, school: school || c.issuer, location: more.join(", "), startDate: certs[i].start ?? "", endDate: c.date, description: "" });
      } else keep.push(c);
    }
    d.certifications = keep;
  }

  // Unknown sections → the user's own sections, so nothing from the upload is lost.
  d.custom = others
    .map((o): CustomSection => ({
      id: uid(),
      title: o.title,
      items: entries(o.lines).map((e) => {
        const [first, ...more] = e.head.length ? e.head : [e.body.shift() ?? ""];
        const parts = cells(first ?? "");
        return { id: uid(), title: parts[0] ?? "", subtitle: [...parts.slice(1), ...more].join(", "), date: e.end || e.start, description: e.body.join("\n") };
      }),
    }))
    .filter((s) => s.items.length);

  // Nothing recognised at all: put the whole text in the profile so the user can cut it up.
  if (!d.experience.length && !d.education.length && !d.skills.length && !d.summary)
    d.summary = lines.filter((l) => l.trim() && l.trim() !== name).join("\n");

  return d;
}
