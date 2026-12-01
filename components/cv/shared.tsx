import React from "react";
import type { ResumeData, Experience, Education } from "@/lib/types";

export type TemplateProps = { data: ResumeData; accent: string };

export const FONTS = {
  sans: "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', Times, serif",
  mono: "'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace",
  display: "'Trebuchet MS', 'Segoe UI', Arial, sans-serif",
};

/** A4 at 96dpi. Templates are designed at this size and scaled for previews. */
export const PAGE_W = 794;
export const PAGE_H = 1123;

export function Page({
  children,
  font = FONTS.sans,
  style,
}: {
  children: React.ReactNode;
  font?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className="cv-page"
      style={{
        width: PAGE_W,
        minHeight: PAGE_H,
        background: "#fff",
        color: "#1f2937",
        fontFamily: font,
        fontSize: 13,
        lineHeight: 1.45,
        boxSizing: "border-box",
        position: "relative",
        overflow: "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function fmtDate(v: string) {
  if (!v) return "";
  const m = /^(\d{4})-(\d{2})/.exec(v);
  if (m) return `${MONTHS[Number(m[2]) - 1] ?? ""} ${m[1]}`.trim();
  return v;
}

export function dateRange(start: string, end: string, current?: boolean) {
  const s = fmtDate(start);
  const e = current ? "Present" : fmtDate(end);
  if (s && e) return `${s} – ${e}`;
  return s || e;
}

/** Turns a multi-line description into bullets; a single line stays a paragraph. */
export function Desc({
  text,
  style,
  bullet,
}: {
  text: string;
  style?: React.CSSProperties;
  bullet?: string;
}) {
  const lines = text
    .split("\n")
    .map((l) => l.replace(/^\s*[-•*–]\s*/, "").trim())
    .filter(Boolean);
  if (lines.length === 0) return null;
  if (lines.length === 1) return <p style={{ margin: "3px 0 0", ...style }}>{lines[0]}</p>;
  return (
    <ul style={{ margin: "4px 0 0", padding: 0, listStyle: "none", ...style }}>
      {lines.map((l, i) => (
        <li key={i} style={{ display: "flex", gap: 7, marginTop: 2 }}>
          <span style={{ flexShrink: 0, opacity: 0.8 }}>{bullet ?? "•"}</span>
          <span>{l}</span>
        </li>
      ))}
    </ul>
  );
}

export function contactList(d: ResumeData) {
  const p = d.personal;
  return [
    { key: "email", label: "Email", icon: "✉", value: p.email },
    { key: "phone", label: "Phone", icon: "☎", value: p.phone },
    { key: "location", label: "Location", icon: "⌂", value: p.location },
    { key: "website", label: "Website", icon: "◎", value: p.website },
    { key: "linkedin", label: "LinkedIn", icon: "in", value: p.linkedin },
    { key: "github", label: "GitHub", icon: "</>", value: p.github },
  ].filter((c) => c.value);
}

export function Photo({
  src,
  size,
  radius = "50%",
  border,
}: {
  src: string;
  size: number;
  radius?: string | number;
  border?: string;
}) {
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        objectFit: "cover",
        border,
        flexShrink: 0,
        display: "block",
      }}
    />
  );
}

export function SkillDots({ level, color, empty = "#e5e7eb" }: { level: number; color: string; empty?: string }) {
  return (
    <span style={{ display: "inline-flex", gap: 3 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          style={{ width: 7, height: 7, borderRadius: 7, background: i <= level ? color : empty, display: "inline-block" }}
        />
      ))}
    </span>
  );
}

export function SkillBar({ level, color, track = "#e5e7eb" }: { level: number; color: string; track?: string }) {
  return (
    <div style={{ height: 5, background: track, borderRadius: 4, marginTop: 3 }}>
      <div style={{ height: 5, width: `${(Math.max(1, Math.min(5, level)) / 5) * 100}%`, background: color, borderRadius: 4 }} />
    </div>
  );
}

export const has = {
  summary: (d: ResumeData) => d.summary.trim().length > 0,
  experience: (d: ResumeData) => d.experience.length > 0,
  education: (d: ResumeData) => d.education.length > 0,
  skills: (d: ResumeData) => d.skills.length > 0,
  languages: (d: ResumeData) => d.languages.length > 0,
  certifications: (d: ResumeData) => d.certifications.length > 0,
  projects: (d: ResumeData) => d.projects.length > 0,
  references: (d: ResumeData) => d.references.length > 0,
  interests: (d: ResumeData) => d.interests.trim().length > 0,
  custom: (d: ResumeData) => customSections(d).length > 0,
};

/** User-added sections that have a title or at least one filled item. */
export const customSections = (d: ResumeData) =>
  (d.custom ?? [])
    .map((s) => ({ ...s, items: s.items.filter((i) => i.title || i.subtitle || i.description || i.date) }))
    .filter((s) => s.title.trim() || s.items.length);

export const interestsList = (d: ResumeData) =>
  d.interests
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

// ---------- Reusable section blocks ----------
// Each template supplies its own heading component and colours; the blocks handle content.

type H = (p: { children: React.ReactNode }) => React.ReactElement;

export type BlockOpts = {
  H: H;
  accent: string;
  muted?: string;
  /** "inline": dates on the right of the title; "below": dates under the title */
  dates?: "inline" | "below";
  gap?: number;
  bullet?: string;
};

function ItemHead({
  title,
  sub,
  date,
  o,
}: {
  title: string;
  sub: string;
  date: string;
  o: BlockOpts;
}) {
  const muted = o.muted ?? "#6b7280";
  if (o.dates === "below") {
    return (
      <div>
        <div style={{ fontWeight: 700, fontSize: 13.5 }}>{title}</div>
        {sub && <div style={{ color: o.accent, fontWeight: 600 }}>{sub}</div>}
        {date && <div style={{ color: muted, fontSize: 11.5 }}>{date}</div>}
      </div>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
        <div style={{ fontWeight: 700, fontSize: 13.5 }}>{title}</div>
        {date && <div style={{ color: muted, fontSize: 11.5, whiteSpace: "nowrap" }}>{date}</div>}
      </div>
      {sub && <div style={{ color: o.accent, fontWeight: 600, fontSize: 12.5 }}>{sub}</div>}
    </div>
  );
}

const joinSub = (...parts: string[]) => parts.filter(Boolean).join(" · ");

export function ExperienceItem({ e, o }: { e: Experience; o: BlockOpts }) {
  return (
    <div style={{ marginTop: o.gap ?? 10, breakInside: "avoid" }}>
      <ItemHead
        title={e.jobTitle || "Job title"}
        sub={joinSub(e.company, e.location)}
        date={dateRange(e.startDate, e.endDate, e.current)}
        o={o}
      />
      <Desc text={e.description} bullet={o.bullet} />
    </div>
  );
}

export function EducationItem({ e, o }: { e: Education; o: BlockOpts }) {
  return (
    <div style={{ marginTop: o.gap ?? 10, breakInside: "avoid" }}>
      <ItemHead title={e.degree || "Qualification"} sub={joinSub(e.school, e.location)} date={dateRange(e.startDate, e.endDate)} o={o} />
      <Desc text={e.description} bullet={o.bullet} />
    </div>
  );
}

export function Blocks(d: ResumeData, o: BlockOpts) {
  const { H } = o;
  const muted = o.muted ?? "#6b7280";
  return {
    summary: () =>
      has.summary(d) && (
        <section key="summary">
          <H>Profile</H>
          <p style={{ margin: "6px 0 0" }}>{d.summary}</p>
        </section>
      ),
    experience: () =>
      has.experience(d) && (
        <section key="experience">
          <H>Experience</H>
          {d.experience.map((e) => (
            <ExperienceItem key={e.id} e={e} o={o} />
          ))}
        </section>
      ),
    education: () =>
      has.education(d) && (
        <section key="education">
          <H>Education</H>
          {d.education.map((e) => (
            <EducationItem key={e.id} e={e} o={o} />
          ))}
        </section>
      ),
    projects: () =>
      has.projects(d) && (
        <section key="projects">
          <H>Projects</H>
          {d.projects.map((p) => (
            <div key={p.id} style={{ marginTop: o.gap ?? 8, breakInside: "avoid" }}>
              <div style={{ fontWeight: 700 }}>
                {p.name}
                {p.link && <span style={{ fontWeight: 400, color: muted, fontSize: 11.5 }}> — {p.link}</span>}
              </div>
              <Desc text={p.description} bullet={o.bullet} />
            </div>
          ))}
        </section>
      ),
    certifications: () =>
      has.certifications(d) && (
        <section key="certifications">
          <H>Certifications</H>
          {d.certifications.map((c) => (
            <div key={c.id} style={{ marginTop: 6, display: "flex", justifyContent: "space-between", gap: 10 }}>
              <span>
                <b>{c.name}</b>
                {c.issuer && <span style={{ color: muted }}> · {c.issuer}</span>}
              </span>
              {c.date && <span style={{ color: muted, fontSize: 11.5 }}>{fmtDate(c.date)}</span>}
            </div>
          ))}
        </section>
      ),
    skillsTags: (tagStyle?: React.CSSProperties) =>
      has.skills(d) && (
        <section key="skills">
          <H>Skills</H>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {d.skills.map((s) => (
              <span
                key={s.id}
                style={{
                  padding: "3px 9px",
                  borderRadius: 4,
                  background: `${o.accent}14`,
                  color: o.accent,
                  fontSize: 12,
                  fontWeight: 600,
                  ...tagStyle,
                }}
              >
                {s.name}
              </span>
            ))}
          </div>
        </section>
      ),
    skillsBars: (barColor = o.accent, track?: string) =>
      has.skills(d) && (
        <section key="skills">
          <H>Skills</H>
          {d.skills.map((s) => (
            <div key={s.id} style={{ marginTop: 7 }}>
              <div style={{ fontSize: 12.5 }}>{s.name}</div>
              <SkillBar level={s.level} color={barColor} track={track} />
            </div>
          ))}
        </section>
      ),
    skillsDots: (dot = o.accent, empty?: string) =>
      has.skills(d) && (
        <section key="skills">
          <H>Skills</H>
          {d.skills.map((s) => (
            <div key={s.id} style={{ marginTop: 6, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12.5 }}>{s.name}</span>
              <SkillDots level={s.level} color={dot} empty={empty} />
            </div>
          ))}
        </section>
      ),
    skillsList: () =>
      has.skills(d) && (
        <section key="skills">
          <H>Skills</H>
          <p style={{ margin: "6px 0 0" }}>{d.skills.map((s) => s.name).join(" · ")}</p>
        </section>
      ),
    languages: () =>
      has.languages(d) && (
        <section key="languages">
          <H>Languages</H>
          {d.languages.map((l) => (
            <div key={l.id} style={{ marginTop: 5, display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span>{l.name}</span>
              <span style={{ color: muted, fontSize: 12 }}>{l.level}</span>
            </div>
          ))}
        </section>
      ),
    references: () =>
      has.references(d) && (
        <section key="references">
          <H>References</H>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 18px", marginTop: 6 }}>
            {d.references.map((r) => (
              <div key={r.id} style={{ breakInside: "avoid" }}>
                <div style={{ fontWeight: 700 }}>{r.name}</div>
                <div style={{ color: muted, fontSize: 12 }}>{[r.position, r.company].filter(Boolean).join(", ")}</div>
                {r.contact && <div style={{ fontSize: 12 }}>{r.contact}</div>}
              </div>
            ))}
          </div>
        </section>
      ),
    referencesStack: () =>
      has.references(d) && (
        <section key="references">
          <H>References</H>
          {d.references.map((r) => (
            <div key={r.id} style={{ marginTop: 6 }}>
              <div style={{ fontWeight: 700 }}>{r.name}</div>
              <div style={{ opacity: 0.8, fontSize: 12 }}>{[r.position, r.company].filter(Boolean).join(", ")}</div>
              {r.contact && <div style={{ fontSize: 12, wordBreak: "break-word" }}>{r.contact}</div>}
            </div>
          ))}
        </section>
      ),
    /** One <section> per user-added section (an array, so it can sit anywhere a block can). */
    custom: () =>
      customSections(d).map((sec) => (
        <section key={`custom-${sec.id}`}>
          <H>{sec.title || "Additional"}</H>
          {sec.items.map((it) => (
            <div key={it.id} style={{ marginTop: o.gap ?? 8, breakInside: "avoid" }}>
              {(it.title || it.date) && <ItemHead title={it.title} sub={it.subtitle} date={fmtDate(it.date)} o={o} />}
              {!it.title && !it.date && it.subtitle && <div style={{ color: o.accent, fontWeight: 600 }}>{it.subtitle}</div>}
              <Desc text={it.description} bullet={o.bullet} />
            </div>
          ))}
        </section>
      )),
    interests: () =>
      has.interests(d) && (
        <section key="interests">
          <H>Interests</H>
          <p style={{ margin: "6px 0 0" }}>{interestsList(d).join(" · ")}</p>
        </section>
      ),
  };
}

/** Vertical list of sections. Block layout (not flex) so the PDF splits cleanly across pages. */
export function Stack({ children, gap = 18 }: { children: React.ReactNode; gap?: number }) {
  const items = React.Children.toArray(children);
  return (
    <div>
      {items.map((c, i) => (
        <div key={i} style={{ marginTop: i === 0 ? 0 : gap }}>
          {c}
        </div>
      ))}
    </div>
  );
}

/**
 * Two side-by-side columns built with floats. Flex/grid rows don't split across PDF pages
 * in Chrome, floats do — so long CVs flow onto page 2 instead of jumping there whole.
 */
export function Columns({ children, left = 62, gap = 28 }: { children: [React.ReactNode, React.ReactNode]; left?: number; gap?: number }) {
  // Gap as a percentage of an ~690px content width; plain block + clear (not flow-root) so Chrome can paginate.
  const g = (gap / 690) * 100;
  return (
    <div>
      <div style={{ float: "left", width: `${left - g / 2}%` }}>{children[0]}</div>
      <div style={{ float: "right", width: `${100 - left - g / 2}%` }}>{children[1]}</div>
      <div style={{ clear: "both" }} />
    </div>
  );
}
