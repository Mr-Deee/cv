"use client";

import { useMemo, useState } from "react";
import { uid, type ResumeData } from "@/lib/types";

/**
 * Shows the text of an uploaded CV line by line, coloured by the section each line ended up in,
 * and lets the user send any line (or several) to a section of the editable CV.
 */

type SectionId =
  | "personal" | "summary" | "experience" | "education" | "skills" | "languages"
  | "certifications" | "projects" | "references" | "interests";

export const SECTION_STYLE: Record<SectionId | "heading" | "unused", { label: string; color: string; bg: string }> = {
  personal: { label: "Personal", color: "#4f46e5", bg: "#eef2ff" },
  summary: { label: "Profile", color: "#0891b2", bg: "#ecfeff" },
  experience: { label: "Experience", color: "#2563eb", bg: "#eff6ff" },
  education: { label: "Education", color: "#7c3aed", bg: "#f5f3ff" },
  skills: { label: "Skills", color: "#059669", bg: "#ecfdf5" },
  languages: { label: "Languages", color: "#0d9488", bg: "#f0fdfa" },
  certifications: { label: "Certifications", color: "#a16207", bg: "#fefce8" },
  projects: { label: "Projects", color: "#c2410c", bg: "#fff7ed" },
  references: { label: "References", color: "#be185d", bg: "#fdf2f8" },
  interests: { label: "Interests", color: "#65a30d", bg: "#f7fee7" },
  heading: { label: "Heading", color: "#94a3b8", bg: "#f8fafc" },
  unused: { label: "Not used", color: "#dc2626", bg: "#fef2f2" },
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/^\s*([•●▪■◦○·‣⁃∙*\-–—>➢➤✓✔]|\d+[.)])\s+/, "")
    .replace(/https?:\/\/(www\.)?/g, "")
    .replace(/[^\p{L}\p{N}@.+/]+/gu, " ")
    .trim();

const HEADING_RE =
  /^(professional |personal |career |work |key |core |technical |relevant |academic |employment |job |educational |other )?(summary|profile|about( me)?|objective|experience|history|work history|employment( history)?|education|background|qualifications|skills|strengths|competencies|competences|expertise|abilities|languages?|certifications?|certificates|licen[sc]es|courses|training|awards?|honou?rs|achievements|accomplishments|projects|publications|portfolio|volunteering|references|referees|interests|hobbies|activities|contact( details)?|details|information|personal (details|information))$/i;

function isHeading(line: string) {
  const t = line.replace(/[:#*_]/g, "").trim();
  if (!t || t.length > 40) return false;
  if (HEADING_RE.test(t)) return true;
  return t === t.toUpperCase() && /[A-Z]/.test(t) && t.split(/\s+/).length <= 4 && !/[@\d]/.test(t);
}

/** Every piece of text in the CV, tagged with its section. */
function fieldTexts(d: ResumeData): [SectionId, string][] {
  const out: [SectionId, string][] = [];
  const push = (sec: SectionId, ...vals: (string | undefined)[]) =>
    vals.forEach((v) => v && v.split("\n").forEach((x) => x.trim() && out.push([sec, norm(x)])));
  const p = d.personal;
  push("personal", p.fullName, p.jobTitle, p.email, p.phone, p.location, p.website, p.linkedin, p.github);
  push("summary", ...d.summary.split(/(?<=[.!?])\s+/));
  d.experience.forEach((e) => push("experience", e.jobTitle, e.company, e.location, e.description));
  d.education.forEach((e) => push("education", e.degree, e.school, e.location, e.description));
  d.skills.forEach((s) => push("skills", s.name));
  d.languages.forEach((l) => push("languages", l.name));
  d.certifications.forEach((c) => push("certifications", c.name, c.issuer));
  d.projects.forEach((x) => push("projects", x.name, x.link, x.description));
  d.references.forEach((r) => push("references", r.name, r.position, r.company, r.contact));
  push("interests", ...d.interests.split(","));
  d.custom.forEach((c) => c.items.forEach((it) => push("projects", it.title, it.subtitle, it.description)));
  return out.filter(([, t]) => t.length >= 2);
}

function classify(line: string, fields: [SectionId, string][]): SectionId | "heading" | "unused" {
  const n = norm(line);
  if (!n) return "heading";
  // An exact match wins even over heading-like lines (e.g. a name written in capitals).
  for (const [sec, t] of fields) if (t === n) return sec;
  if (isHeading(line)) return "heading";
  // Then: the line is part of a field, or a field of reasonable length appears in the line.
  for (const [sec, t] of fields) if (n.length >= 6 && t.includes(n)) return sec;
  let best: [SectionId, number] | null = null;
  for (const [sec, t] of fields) {
    if (t.length < 3 || !n.includes(t)) continue;
    // On a tie prefer a body section over the header (a job title also appears in Personal).
    if (!best || t.length > best[1] || (t.length === best[1] && best[0] === "personal")) best = [sec, t.length];
  }
  if (best && best[1] >= Math.min(8, n.length * 0.3)) return best[0];
  // Lines that are only dates belong to the entry above; don't flag them.
  if (/^[\p{N}\s/.\-–—]*(present|current|now|today)?[\p{N}\s/.\-–—]*$/iu.test(n) || /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? ?\d{4}/i.test(n)) return "heading";
  return "unused";
}

// ---- Applying a line to a section ------------------------------------------------------

type Target =
  | "fullName" | "jobTitle" | "email" | "phone" | "location" | "website" | "linkedin" | "github"
  | "summary" | "newJob" | `bullet:${string}` | "newEdu" | `eduDetail:${string}`
  | "skills" | "languages" | "certifications" | "newProject" | `projDetail:${string}` | "references" | "interests"
  | `custom:${string}` | `newSection:${string}`;

const clean = (s: string) => s.replace(/^\s*([•●▪■◦○·‣⁃∙*\-–—>➢➤✓✔]|\d+[.)])\s+/, "").trim();
const splitItems = (s: string) =>
  clean(s.replace(/^[^:]{2,30}:\s*/, "")).split(/\s*[,;|•·]\s*/).map((x) => x.trim()).filter(Boolean);

export function applyLines(d: ResumeData, lines: string[], target: Target): { data: ResumeData; section: SectionId | `custom:${string}` } {
  const text = lines.map(clean).filter(Boolean);
  const one = text.join(" ");
  const next: ResumeData = structuredClone(d);
  const personal = ["fullName", "jobTitle", "email", "phone", "location", "website", "linkedin", "github"] as const;
  if ((personal as readonly string[]).includes(target)) {
    next.personal[target as (typeof personal)[number]] = one;
    return { data: next, section: "personal" };
  }
  if (target === "summary") {
    next.summary = [next.summary.trim(), one].filter(Boolean).join(next.summary.trim() ? " " : "");
    return { data: next, section: "summary" };
  }
  if (target === "newJob") {
    next.experience.push({ id: uid(), jobTitle: text[0] ?? "", company: "", location: "", startDate: "", endDate: "", current: false, description: text.slice(1).join("\n") });
    return { data: next, section: "experience" };
  }
  if (target.startsWith("bullet:")) {
    const e = next.experience.find((x) => x.id === target.slice(7));
    if (e) e.description = [e.description.trim(), ...text].filter(Boolean).join("\n");
    return { data: next, section: "experience" };
  }
  if (target === "newEdu") {
    next.education.push({ id: uid(), degree: text[0] ?? "", school: text[1] ?? "", location: "", startDate: "", endDate: "", description: text.slice(2).join("\n") });
    return { data: next, section: "education" };
  }
  if (target.startsWith("eduDetail:")) {
    const e = next.education.find((x) => x.id === target.slice(10));
    if (e) e.description = [e.description.trim(), ...text].filter(Boolean).join("\n");
    return { data: next, section: "education" };
  }
  if (target === "skills") {
    const have = new Set(next.skills.map((s) => s.name.toLowerCase()));
    for (const name of text.flatMap(splitItems)) if (!have.has(name.toLowerCase())) { next.skills.push({ id: uid(), name, level: 4 }); have.add(name.toLowerCase()); }
    return { data: next, section: "skills" };
  }
  if (target === "languages") {
    for (const item of text.flatMap(splitItems)) {
      const m = /^(.+?)\s*[(\-–:]\s*([^)]+)\)?$/.exec(item);
      next.languages.push({ id: uid(), name: (m ? m[1] : item).trim(), level: (m ? m[2] : "").trim() });
    }
    return { data: next, section: "languages" };
  }
  if (target === "certifications") {
    for (const t of text) {
      const year = /\b(19|20)\d{2}\b/.exec(t)?.[0] ?? "";
      next.certifications.push({ id: uid(), name: t.replace(year, "").replace(/[\s,–—-]+$/, "").trim(), issuer: "", date: year });
    }
    return { data: next, section: "certifications" };
  }
  if (target === "newProject") {
    next.projects.push({ id: uid(), name: text[0] ?? "", link: "", description: text.slice(1).join("\n") });
    return { data: next, section: "projects" };
  }
  if (target.startsWith("projDetail:")) {
    const p = next.projects.find((x) => x.id === target.slice(11));
    if (p) p.description = [p.description.trim(), ...text].filter(Boolean).join("\n");
    return { data: next, section: "projects" };
  }
  if (target.startsWith("newSection:") || target.startsWith("custom:")) {
    let sec = next.custom.find((c) => `custom:${c.id}` === target);
    if (!sec) {
      sec = { id: uid(), title: target.slice(11) || "New section", items: [] };
      next.custom.push(sec);
    }
    sec.items.push({ id: uid(), title: text[0] ?? "", subtitle: "", date: "", description: text.slice(1).join("\n") });
    return { data: next, section: `custom:${sec.id}` };
  }
  if (target === "references") {
    next.references.push({ id: uid(), name: text[0] ?? "", position: text[1] ?? "", company: text[2] ?? "", contact: text.slice(3).join(", ") });
    return { data: next, section: "references" };
  }
  next.interests = [next.interests.trim(), ...text.flatMap(splitItems)].filter(Boolean).join(", ");
  return { data: next, section: "interests" };
}

function TargetSelect({ d, onPick, label = "Add to…" }: { d: ResumeData; onPick: (t: Target) => void; label?: string }) {
  const short = (s: string, n = 34) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  return (
    <select
      value=""
      onChange={(e) => e.target.value && onPick(e.target.value as Target)}
      className="w-[84px] rounded-md border border-slate-200 bg-white px-1 py-0.5 text-xs text-slate-600 hover:border-indigo-400 focus:border-indigo-500 focus:outline-none"
      aria-label="Move this text to a section"
    >
      <option value="">{label}</option>
      <optgroup label="Personal details">
        <option value="fullName">Full name</option>
        <option value="jobTitle">Job title</option>
        <option value="email">Email</option>
        <option value="phone">Phone</option>
        <option value="location">Location</option>
        <option value="website">Website</option>
        <option value="linkedin">LinkedIn</option>
        <option value="github">GitHub</option>
      </optgroup>
      <option value="summary">Profile summary (append)</option>
      <optgroup label="Experience">
        <option value="newJob">＋ New job (first line = job title)</option>
        {d.experience.map((e) => (
          <option key={e.id} value={`bullet:${e.id}`}>Bullet in: {short([e.jobTitle, e.company].filter(Boolean).join(" at ") || "(untitled job)")}</option>
        ))}
      </optgroup>
      <optgroup label="Education">
        <option value="newEdu">＋ New education (degree, school)</option>
        {d.education.map((e) => (
          <option key={e.id} value={`eduDetail:${e.id}`}>Detail in: {short(e.degree || e.school || "(untitled)")}</option>
        ))}
      </optgroup>
      <option value="skills">Skills (comma lists are split)</option>
      <option value="languages">Languages</option>
      <option value="certifications">Certifications / awards</option>
      <optgroup label="Projects & other">
        <option value="newProject">＋ New project / item</option>
        {d.projects.map((p) => (
          <option key={p.id} value={`projDetail:${p.id}`}>Line in: {short(p.name || "(untitled)")}</option>
        ))}
      </optgroup>
      <optgroup label="Your own sections">
        {d.custom.map((c) => (
          <option key={c.id} value={`custom:${c.id}`}>Entry in: {short(c.title || "(untitled)")}</option>
        ))}
        <option value="newSection:">＋ New section…</option>
      </optgroup>
      <option value="references">Reference (name, position, organisation, contact)</option>
      <option value="interests">Interests</option>
    </select>
  );
}

export default function SourcePanel({
  data,
  onChange,
  onJump,
  onReparse,
}: {
  data: ResumeData;
  onChange: (d: ResumeData) => void;
  onJump: (section: string) => void;
  /** Re-reads the uploaded file with the current reader (replaces the content). */
  onReparse?: () => Promise<string | null>;
}) {
  const [reparsing, setReparsing] = useState(false);
  const [reparseError, setReparseError] = useState("");
  const [onlyUnused, setOnlyUnused] = useState(false);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<{ text: string; section: string } | null>(null);

  const lines = useMemo(() => data.source.split("\n").map((l) => l.replace(/\s+$/, "")), [data.source]);
  const fields = useMemo(() => fieldTexts(data), [data]);
  const tags = useMemo(() => lines.map((l) => (l.trim() ? classify(l, fields) : null)), [lines, fields]);

  const counts: [SectionId, number][] = (
    [
      ["personal", Object.entries(data.personal).filter(([k, v]) => k !== "photo" && v).length],
      ["summary", data.summary.trim() ? 1 : 0],
      ["experience", data.experience.length],
      ["education", data.education.length],
      ["skills", data.skills.length],
      ["languages", data.languages.length],
      ["certifications", data.certifications.length],
      ["projects", data.projects.length],
      ["references", data.references.length],
      ["interests", data.interests.split(",").filter((x) => x.trim()).length],
    ] as [SectionId, number][]
  );
  const unused = tags.filter((t) => t === "unused").length;

  function apply(idx: number[], target: Target) {
    if (target === "newSection:") {
      const title = prompt("Name of the new section (e.g. Awards, Volunteering)")?.trim();
      if (!title) return;
      target = `newSection:${title}`;
    }
    const { data: next, section } = applyLines(data, idx.map((i) => lines[i]), target);
    onChange(next);
    setPicked(new Set());
    const label = section.startsWith("custom:")
      ? next.custom.find((c) => `custom:${c.id}` === section)?.title ?? "your section"
      : SECTION_STYLE[section as SectionId].label;
    setToast({ text: `Added ${idx.length > 1 ? `${idx.length} lines` : "line"} to ${label}`, section });
  }

  const toggle = (i: number) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="text-sm font-semibold text-slate-800">What we found in your CV</div>
          {onReparse && (
            <button
              disabled={reparsing}
              onClick={async () => {
                if (!confirm("Read your uploaded file again with the improved reader?\n\nThis replaces the CV's content (job titles, employers, dates, bullets, education, referees…) with a fresh reading. Your photo, style and your own added sections are kept.")) return;
                setReparsing(true);
                setReparseError((await onReparse()) ?? "");
                setReparsing(false);
              }}
              className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-indigo-600 ring-1 ring-indigo-200 hover:bg-indigo-50 disabled:opacity-50"
            >
              {reparsing ? "Reading…" : "↻ Re-read my file"}
            </button>
          )}
        </div>
        {reparseError && <p className="mt-1 text-xs text-red-600">{reparseError}</p>}
        <p className="mt-0.5 text-xs text-slate-500">Click a section to edit it.</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {counts.map(([sec, n]) => (
            <button
              key={sec}
              onClick={() => onJump(sec)}
              className="rounded-full px-2.5 py-1 text-xs font-semibold transition hover:brightness-95"
              style={{ background: n ? SECTION_STYLE[sec].bg : "#f1f5f9", color: n ? SECTION_STYLE[sec].color : "#94a3b8" }}
            >
              {SECTION_STYLE[sec].label} {n > 0 ? `· ${n}` : "· none"}
            </button>
          ))}
        </div>
        <div className={`mt-3 rounded-lg px-3 py-2 text-xs ${unused ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
          {unused
            ? `${unused} line${unused > 1 ? "s" : ""} from your original CV ${unused > 1 ? "aren't" : "isn't"} in any section yet (marked red). Use “Add to…” to put ${unused > 1 ? "them" : "it"} where ${unused > 1 ? "they belong" : "it belongs"}.`
            : "Every line of your original CV is in a section. 🎉"}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold text-slate-800">Original CV</div>
        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          <input type="checkbox" checked={onlyUnused} onChange={(e) => setOnlyUnused(e.target.checked)} />
          Only show lines not used
        </label>
      </div>

      {picked.size > 0 && (
        <div className="sticky top-0 z-10 flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs text-white shadow">
          <span className="flex-1 font-semibold">{picked.size} line{picked.size > 1 ? "s" : ""} selected</span>
          <TargetSelect d={data} label="Add all to…" onPick={(t) => apply([...picked].sort((a, b) => a - b), t)} />
          <button onClick={() => setPicked(new Set())} className="px-1 opacity-80 hover:opacity-100">✕</button>
        </div>
      )}

      {toast && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <span className="flex-1">✓ {toast.text}</span>
          <button onClick={() => onJump(toast.section)} className="font-semibold underline">Edit it</button>
          <button onClick={() => setToast(null)} aria-label="Dismiss">✕</button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white text-[13px] shadow-sm">
        {lines.map((line, i) => {
          const tag = tags[i];
          if (!tag) return onlyUnused ? null : <div key={i} className="h-2" />;
          if (onlyUnused && tag !== "unused") return null;
          const st = SECTION_STYLE[tag];
          const heading = tag === "heading";
          return (
            <div
              key={i}
              className="group flex items-start gap-2 border-b border-slate-50 px-2 py-1"
              style={{ borderLeft: `3px solid ${heading ? "transparent" : st.color}`, background: picked.has(i) ? "#eef2ff" : tag === "unused" ? st.bg : undefined }}
            >
              <input type="checkbox" className="mt-1 shrink-0" checked={picked.has(i)} onChange={() => toggle(i)} aria-label="Select line" />
              <div className={`min-w-0 flex-1 whitespace-pre-wrap break-words ${heading ? "font-semibold text-slate-400" : "text-slate-800"}`}>{line.trim()}</div>
              {!heading && (
                <span className="mt-0.5 shrink-0 rounded px-1.5 text-[10px] font-semibold" style={{ color: st.color, background: st.bg }}>
                  {st.label}
                </span>
              )}
              <div className={`shrink-0 ${tag === "unused" ? "" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"}`}>
                <TargetSelect d={data} onPick={(t) => apply([i], t)} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-slate-400">
        Tip: tick several lines (e.g. a block of bullet points) and use “Add all to…” to move them in one go. Edit the wording itself in the
        Content tab.
      </p>
    </div>
  );
}
