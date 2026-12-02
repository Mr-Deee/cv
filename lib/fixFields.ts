// "Fix mixed-up fields": tidies a CV whose fields were filled the wrong way round (by an older reader or by
// hand) without re-reading the file, so entries the user added themselves are kept.
import { DEGREE_WORDS, SCHOOL_WORDS, isJob, isOrg, normDate } from "./cvParse";
import type { ResumeData } from "./types";

const NOW_TAIL = /\s*[-–—|,]?\s*(?:to\s*date|till\s*date|until\s*(?:date|now)|up\s*to\s*date|present|current(?:ly)?|now|ongoing)\s*$/i;
// Roles that contain an "organisation" word ("National Service" in Ghana).
const ROLE_PHRASE = /\b(national service|service personnel|nss personnel|teaching assistant)\b/i;
const looksJob = (s: string) => !!s && ((isJob(s) && !isOrg(s)) || ROLE_PHRASE.test(s));
const looksOrg = (s: string) => !!s && isOrg(s) && !isJob(s);
/** "Anthony Davor", "George Amankwah" — 2–4 capitalised words, not a job or an organisation. */
const looksPerson = (s: string) =>
  /^[\p{Lu}][\p{L}'’.-]+(\s+[\p{Lu}][\p{L}'’.-]*){1,3}$/u.test(s.trim()) && !isJob(s) && !isOrg(s);

/** Month inputs need "YYYY-MM"; turn "Jan 2020" / "01/2020" into that, leave anything else alone. */
const tidyDate = (v: string) => {
  const n = normDate(v || "");
  return /^\d{4}(-\d{2})?$/.test(n) ? n : v;
};

export function fixResume(input: ResumeData): { data: ResumeData; changes: string[] } {
  const d: ResumeData = structuredClone(input);
  const changes: string[] = [];

  // Personal details: surname that landed in "Job title", icons stuck to the email/phone.
  const p = d.personal;
  const jt = p.jobTitle.trim();
  if (jt && !isJob(jt) && !isOrg(jt) && jt === jt.toUpperCase() && /^[\p{L}'’-]+(\s[\p{L}'’-]+)?$/u.test(jt) && p.fullName && p.fullName.split(/\s+/).length <= 3) {
    const part = jt.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (m) => m.toUpperCase());
    p.fullName = `${p.fullName} ${part}`;
    p.jobTitle = "";
    changes.push(`Name completed: ${p.fullName} (it was in the job title field)`);
  }
  const email = /[\w.+-]+@[\w-]+\.[\w.-]+/.exec(p.email)?.[0];
  if (email && email !== p.email) { p.email = email; changes.push("Email tidied"); }
  const phone = p.phone.replace(/^[^+\d(]+/, "").trim();
  if (phone !== p.phone) { p.phone = phone; changes.push("Phone tidied"); }

  for (const e of d.experience) {
    const label = () => e.jobTitle || e.company || "a job";
    // "-To Date" left in a text field: the job is current and the date given is its start.
    for (const k of ["jobTitle", "company", "location"] as const) {
      if (NOW_TAIL.test(e[k])) {
        e[k] = e[k].replace(NOW_TAIL, "").trim();
        if (!e.current) {
          e.current = true;
          if (!e.startDate && e.endDate) { e.startDate = e.endDate; }
          e.endDate = "";
        }
        changes.push(`${label()}: set to “I currently work here”`);
      }
    }
    if (looksOrg(e.jobTitle) && looksJob(e.company)) {
      [e.jobTitle, e.company] = [e.company, e.jobTitle];
      changes.push(`Swapped job title and employer: ${e.jobTitle} at ${e.company}`);
    }
    const s = tidyDate(e.startDate), en = tidyDate(e.endDate);
    if (s !== e.startDate || en !== e.endDate) { e.startDate = s; e.endDate = en; changes.push(`${label()}: dates tidied`); }
  }

  for (const e of d.education) {
    const degreeLooksSchool = SCHOOL_WORDS.test(e.degree) && !DEGREE_WORDS.test(e.degree);
    const schoolLooksDegree = DEGREE_WORDS.test(e.school) && !SCHOOL_WORDS.test(e.school);
    if (degreeLooksSchool && (schoolLooksDegree || !e.school)) {
      [e.degree, e.school] = [e.school, e.degree];
      changes.push(`Swapped degree and school: ${e.degree || "(degree)"} — ${e.school}`);
    }
  }

  for (const r of d.references) {
    const before = JSON.stringify(r);
    // A person's name written in another field as "Name - Role" or "Name, Role".
    if (!looksPerson(r.name)) {
      for (const k of ["position", "company", "contact"] as const) {
        const m = /^(.+?)\s*[-–—,:|]\s*(.+)$/.exec(r[k]);
        if (m && looksPerson(m[1]) && !/@|\d{5}/.test(m[1])) {
          const orgFromName = r.name;
          r.name = m[1].trim();
          r[k] = "";
          if (k === "contact") r.contact = m[2].trim();
          else if (!r.position || k === "position") r.position = m[2].trim();
          if (orgFromName && !r.company) r.company = orgFromName;
          else if (orgFromName && orgFromName !== r.company) r.position = [r.position, orgFromName].filter(Boolean).join(", ");
          break;
        }
        if (looksPerson(r[k]) && (isOrg(r.name) || isJob(r.name))) {
          const other = r.name;
          r.name = r[k];
          r[k] = "";
          if (isOrg(other) && !r.company) r.company = other;
          else if (!r.position) r.position = other;
          break;
        }
      }
    }
    // Position and organisation the wrong way round.
    if (looksOrg(r.position) && (looksJob(r.company) || !r.company)) [r.position, r.company] = [r.company, r.position];
    if (JSON.stringify(r) !== before) changes.push(`Referee fixed: ${r.name}${r.position ? `, ${r.position}` : ""}${r.company ? ` — ${r.company}` : ""}`);
  }

  return { data: d, changes };
}
