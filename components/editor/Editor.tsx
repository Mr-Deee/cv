"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import ScaledResume from "../ScaledResume";
import TemplateThumb from "../TemplateThumb";
import ListSection from "./ListSection";
import PhotoInput from "./PhotoInput";
import SourcePanel from "./SourcePanel";
import CustomSections from "./CustomSections";
import StyleEditor from "./StyleEditor";
import { fixResume } from "@/lib/fixFields";
import { DEFAULT_DESIGN } from "../cv/styleTemplate";
import { analyzeDocxDesign, analyzePdfDesign } from "../original/analyzeDesign";
import { ACCENTS, TEMPLATES, getTemplateMeta } from "@/lib/templateMeta";
import type {
  Certification,
  Education,
  Experience,
  Language,
  Project,
  Reference,
  ResumeData,
  ResumeRecord,
  Skill,
} from "@/lib/types";

type SaveState = "saved" | "saving" | "unsaved" | "error";
type Doc = Pick<ResumeRecord, "title" | "template" | "accent" | "data">;

const SECTIONS = [
  { id: "personal", label: "Personal details", icon: "👤" },
  { id: "summary", label: "Profile summary", icon: "📝" },
  { id: "experience", label: "Experience", icon: "💼" },
  { id: "education", label: "Education", icon: "🎓" },
  { id: "skills", label: "Skills", icon: "⭐" },
  { id: "languages", label: "Languages", icon: "🌍" },
  { id: "certifications", label: "Certifications", icon: "📜" },
  { id: "projects", label: "Projects", icon: "🛠" },
  { id: "references", label: "References", icon: "🤝" },
  { id: "interests", label: "Interests", icon: "🎯" },
] as const;

export default function Editor({ initial, original = null }: { initial: ResumeRecord; original?: "pdf" | "docx" | "text" | "html" | null }) {
  const [doc, setDoc] = useState<Doc>({ title: initial.title, template: initial.template, accent: initial.accent, data: initial.data });
  const [save, setSave] = useState<SaveState>("saved");
  const [tab, setTab] = useState<"content" | "design" | "original">("content");
  const [openSection, setOpenSection] = useState<string>("personal");
  const [mobileView, setMobileView] = useState<"edit" | "preview">("edit");
  const [imported, setImported] = useState<string | null>(null);
  const [rightView, setRightView] = useState<"design" | "original">("design");
  const [designState, setDesignState] = useState<"idle" | "reading" | "done" | "error">("idle");
  const [autoDesign, setAutoDesign] = useState(false);
  const [fixNote, setFixNote] = useState<string[] | null>(null);
  const [fixUndo, setFixUndo] = useState<ResumeData | null>(null);
  const [autoFix, setAutoFix] = useState(true);
  useEffect(() => {
    const url = new URL(window.location.href);
    const m = url.searchParams.get("imported");
    if (m) {
      setImported(m);
      if (latest.current.data.source) setTab("original");
      if (original) setRightView("original");
      // Read the upload's design right away so "Your CV's style" is ready.
      if ((original === "pdf" || original === "docx") && !latest.current.data.design) setAutoDesign(true);
      url.searchParams.delete("imported");
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  }, [original]);

  const dirty = useRef(false);
  const latest = useRef(doc);
  latest.current = doc;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persist = useCallback(async (keepalive = false) => {
    if (!dirty.current) return true;
    dirty.current = false;
    setSave("saving");
    try {
      const res = await fetch(`/api/resumes/${initial.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(latest.current),
        keepalive,
      });
      if (!res.ok) throw new Error();
      setSave(dirty.current ? "unsaved" : "saved");
      return true;
    } catch {
      dirty.current = true;
      setSave("error");
      return false;
    }
  }, [initial.id]);

  // Autosave ~0.8s after the last change.
  const change = (patch: Partial<Doc>) => {
    setDoc((d) => ({ ...d, ...patch }));
    dirty.current = true;
    setSave("unsaved");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => persist(), 800);
  };
  const setData = <K extends keyof ResumeData>(key: K, value: ResumeData[K]) => change({ data: { ...latest.current.data, [key]: value } });
  const setPersonal = (key: keyof ResumeData["personal"], value: string) =>
    change({ data: { ...latest.current.data, personal: { ...latest.current.data.personal, [key]: value } } });

  useEffect(() => {
    const flush = () => {
      if (dirty.current) persist(true);
    };
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        flush();
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [persist]);

  /** Reads colours, sizes, shapes and layout from the uploaded file and switches to "Your CV's style". */
  async function readDesign() {
    setDesignState("reading");
    try {
      let design;
      if (original === "pdf") design = await analyzePdfDesign(`/api/resumes/${initial.id}/original?pristine=1`);
      else {
        const res = await fetch(`/api/resumes/${initial.id}/original/edits`);
        design = analyzeDocxDesign((await res.json()).paragraphs ?? []);
      }
      change({ data: { ...latest.current.data, design, designOriginal: design }, template: "mystyle", accent: design.heading });
      setDesignState("done");
    } catch (e) {
      console.error(e);
      setDesignState("error");
    }
  }
  useEffect(() => {
    if (autoDesign) {
      setAutoDesign(false);
      readDesign();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDesign]);

  /** Colour swatches: in "My style" they also recolour the style's headings (and their line, if it matched). */
  function setAccent(c: string) {
    const design = latest.current.data.design;
    if (doc.template === "mystyle" && design) {
      const rule = design.headingRule && design.headingRule.color === design.heading ? { ...design.headingRule, color: c } : design.headingRule;
      change({ accent: c, data: { ...latest.current.data, design: { ...design, heading: c, headingRule: rule } } });
    } else change({ accent: c });
  }

  // When a CV opens, fix fields that are the wrong way round (e.g. employer in "Job title") right away.
  useEffect(() => {
    if (!autoFix) return;
    setAutoFix(false);
    const before = latest.current.data;
    const { data: fixed, changes } = fixResume(before);
    if (changes.length) {
      change({ data: fixed });
      setFixUndo(before);
      setFixNote(changes);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFix]);

  async function downloadPdf() {
    const w = window.open("about:blank", "_blank");
    if (timer.current) clearTimeout(timer.current);
    await persist();
    if (w) w.location.href = `/print/${initial.id}?auto=1`;
    else window.location.href = `/print/${initial.id}?auto=1`;
  }

  const d = doc.data;
  const p = d.personal;
  const meta = getTemplateMeta(doc.template);

  const personalField = (key: keyof typeof p, label: string, placeholder = "", type = "text") => (
    <div>
      <label className="label" htmlFor={key}>{label}</label>
      <input id={key} type={type} className="input" placeholder={placeholder} value={p[key]} onChange={(e) => setPersonal(key, e.target.value)} />
    </div>
  );

  const body: Record<string, React.ReactNode> = {
    personal: (
      <div className="space-y-4">
        <PhotoInput value={p.photo} onChange={(v) => setPersonal("photo", v)} supported={meta.photo} />
        <div className="grid grid-cols-2 gap-3">
          {personalField("fullName", "Full name", "Ama Mensah")}
          {personalField("jobTitle", "Job title", "Accountant")}
          {personalField("email", "Email", "you@email.com", "email")}
          {personalField("phone", "Phone", "+233 …")}
          {personalField("location", "Location", "Accra, Ghana")}
          {personalField("website", "Website", "yoursite.com")}
          {personalField("linkedin", "LinkedIn", "linkedin.com/in/…")}
          {personalField("github", "GitHub", "github.com/…")}
        </div>
      </div>
    ),
    summary: (
      <div>
        <textarea
          rows={6}
          className="input"
          placeholder="2–4 sentences on who you are, your strongest experience and what you're looking for."
          value={d.summary}
          onChange={(e) => setData("summary", e.target.value)}
        />
        <p className="mt-1 text-xs text-slate-400">{d.summary.length} characters · aim for 300–600</p>
      </div>
    ),
    experience: (
      <ListSection<Experience>
        items={d.experience}
        onChange={(v) => setData("experience", v)}
        addLabel="Add job"
        itemTitle={(e) => [e.jobTitle, e.company].filter(Boolean).join(" at ")}
        blank={() => ({ jobTitle: "", company: "", location: "", startDate: "", endDate: "", current: false, description: "" })}
        actions={[{ label: "⇄ Swap job title and employer", run: (e) => ({ jobTitle: e.company, company: e.jobTitle }) }]}
        fields={[
          { key: "jobTitle", label: "Job title" },
          { key: "company", label: "Employer" },
          { key: "startDate", label: "Start", type: "month" },
          { key: "endDate", label: "End", type: "month", disabledWhen: (e) => e.current },
          { key: "location", label: "City" },
          { key: "current", label: "I currently work here", type: "checkbox" },
          { key: "description", label: "What you did", type: "textarea", placeholder: "One achievement per line — each line becomes a bullet point", hint: "Tip: start each line with a verb and add numbers where you can." },
        ]}
      />
    ),
    education: (
      <ListSection<Education>
        items={d.education}
        onChange={(v) => setData("education", v)}
        addLabel="Add education"
        itemTitle={(e) => [e.degree, e.school].filter(Boolean).join(" — ")}
        blank={() => ({ degree: "", school: "", location: "", startDate: "", endDate: "", description: "" })}
        actions={[{ label: "⇄ Swap degree and school", run: (e) => ({ degree: e.school, school: e.degree }) }]}
        fields={[
          { key: "degree", label: "Degree / qualification", full: true },
          { key: "school", label: "School" },
          { key: "location", label: "City" },
          { key: "startDate", label: "Start", placeholder: "2019 or 2019-09" },
          { key: "endDate", label: "End", placeholder: "2023 or Present" },
          { key: "description", label: "Details (optional)", type: "textarea", placeholder: "Honours, thesis, key courses…" },
        ]}
      />
    ),
    skills: (
      <ListSection<Skill>
        items={d.skills}
        onChange={(v) => setData("skills", v)}
        addLabel="Add skill"
        itemTitle={(s) => s.name}
        blank={() => ({ name: "", level: 4 })}
        fields={[
          { key: "name", label: "Skill", full: true },
          { key: "level", label: "Level (some templates show this)", type: "level", full: true },
        ]}
      />
    ),
    languages: (
      <ListSection<Language>
        items={d.languages}
        onChange={(v) => setData("languages", v)}
        addLabel="Add language"
        itemTitle={(l) => [l.name, l.level].filter(Boolean).join(" — ")}
        blank={() => ({ name: "", level: "Fluent" })}
        fields={[
          { key: "name", label: "Language" },
          { key: "level", label: "Level", type: "select", options: ["Native", "Fluent", "Advanced", "Intermediate", "Basic"] },
        ]}
      />
    ),
    certifications: (
      <ListSection<Certification>
        items={d.certifications}
        onChange={(v) => setData("certifications", v)}
        addLabel="Add certification"
        itemTitle={(c) => c.name}
        blank={() => ({ name: "", issuer: "", date: "" })}
        fields={[
          { key: "name", label: "Certification", full: true },
          { key: "issuer", label: "Issued by" },
          { key: "date", label: "Year", placeholder: "2024" },
        ]}
      />
    ),
    projects: (
      <ListSection<Project>
        items={d.projects}
        onChange={(v) => setData("projects", v)}
        addLabel="Add project"
        itemTitle={(x) => x.name}
        blank={() => ({ name: "", link: "", description: "" })}
        fields={[
          { key: "name", label: "Project name" },
          { key: "link", label: "Link (optional)" },
          { key: "description", label: "Description", type: "textarea" },
        ]}
      />
    ),
    references: (
      <ListSection<Reference>
        items={d.references}
        onChange={(v) => setData("references", v)}
        addLabel="Add reference"
        itemTitle={(r) => [r.name, r.company].filter(Boolean).join(" — ")}
        blank={() => ({ name: "", position: "", company: "", contact: "" })}
        actions={[
          { label: "⇄ Swap name and organisation", run: (r) => ({ name: r.company, company: r.name }) },
          { label: "⇄ Swap position and organisation", run: (r) => ({ position: r.company, company: r.position }) },
          { label: "⇄ Swap name and position", run: (r) => ({ name: r.position, position: r.name }) },
        ]}
        fields={[
          { key: "name", label: "Name" },
          { key: "position", label: "Position" },
          { key: "company", label: "Organisation" },
          { key: "contact", label: "Email / phone" },
        ]}
      />
    ),
    interests: (
      <textarea rows={3} className="input" placeholder="Reading, Football, Volunteering" value={d.interests} onChange={(e) => setData("interests", e.target.value)} />
    ),
  };

  const count = (id: string) => {
    const v = (d as Record<string, unknown>)[id];
    return Array.isArray(v) ? v.length : null;
  };

  return (
    <div className="flex h-screen flex-col bg-slate-100">
      {/* Top bar */}
      <header className="no-print flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
        <Link
          href="/dashboard"
          onClick={() => persist(true)}
          className="btn-ghost px-2"
          title="Back to my CVs"
        >
          ← <span className="hidden sm:inline">My CVs</span>
        </Link>
        <input
          aria-label="CV name"
          value={doc.title}
          onChange={(e) => change({ title: e.target.value.slice(0, 120) })}
          onBlur={() => !doc.title.trim() && change({ title: "Untitled CV" })}
          className="min-w-0 flex-1 rounded-md border border-transparent px-2 py-1 text-base font-semibold hover:border-slate-200 focus:border-indigo-400 focus:outline-none sm:max-w-xs"
        />
        <span className={`hidden text-xs sm:inline ${save === "error" ? "text-red-600" : "text-slate-400"}`}>
          {save === "saved" ? "✓ Saved" : save === "saving" ? "Saving…" : save === "error" ? "⚠ Not saved — check connection" : "Unsaved changes"}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 p-0.5 lg:hidden">
            {(["edit", "preview"] as const).map((v) => (
              <button key={v} onClick={() => setMobileView(v)} className={`rounded-md px-3 py-1 text-xs font-semibold capitalize ${mobileView === v ? "bg-white shadow" : "text-slate-500"}`}>
                {v}
              </button>
            ))}
          </div>
          <button onClick={downloadPdf} className="btn-primary">⬇ <span className="hidden sm:inline">Download PDF</span></button>
        </div>
      </header>

      {imported && (
        <div className="no-print flex items-start gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <span>📄</span>
          <span className="flex-1">
            <b>Your CV was imported{imported === "ai" ? " with AI" : ""}.</b>{original ? <> On the right you can switch between <b>your original file</b> and the <b>new editable design</b>.</> : null} The <b>Original CV</b> tab shows each line of your file
            coloured by the section it went into — anything red wasn&apos;t placed, use “Add to…” to put it in the right section. Edit
            any text in <b>Content</b>, and change the look in <b>Design &amp; templates</b>.
          </span>
          <button onClick={() => setImported(null)} className="px-1 text-amber-700 hover:text-amber-900" aria-label="Dismiss">✕</button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Left: form */}
        <aside className={`${mobileView === "edit" ? "flex" : "hidden"} w-full flex-col border-r border-slate-200 bg-slate-50 lg:flex lg:w-[480px] lg:shrink-0`}>
          <div className="flex border-b border-slate-200 bg-white px-4">
            {(d.source ? (["content", "original", "design"] as const) : (["content", "design"] as const)).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`-mb-px border-b-2 px-4 py-3 text-sm font-semibold capitalize ${tab === t ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
              >
                {t === "content" ? "Content" : t === "original" ? "Original CV" : "Design & templates"}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {tab === "original" && d.source ? (
              <SourcePanel
                data={d}
                onChange={(next) => change({ data: next })}
                onReparse={async () => {
                  if (timer.current) clearTimeout(timer.current);
                  await persist();
                  const res = await fetch(`/api/resumes/${initial.id}/reparse`, { method: "POST" });
                  const body = await res.json().catch(() => ({}));
                  if (!res.ok || !body.resume) return body.error ?? "Couldn't read the file again.";
                  window.location.reload();
                  return null;
                }}
                onJump={(sec) => {
                  setTab("content");
                  setOpenSection(sec);
                }}
              />
            ) : tab === "content" ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <span className="flex-1 text-xs text-slate-500">Job title and employer (or referee details) the wrong way round?</span>
                  <button
                    onClick={() => {
                      const { data: fixed, changes } = fixResume(latest.current.data);
                      if (!changes.length) { setFixUndo(null); setFixNote(["Everything already looks right — nothing to change."]); return; }
                      setFixUndo(latest.current.data);
                      change({ data: fixed });
                      setFixNote(changes);
                    }}
                    className="shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold text-indigo-600 ring-1 ring-indigo-200 hover:bg-indigo-50"
                  >
                    ✨ Fix mixed-up fields
                  </button>
                </div>
                {fixNote && (
                  <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    {fixUndo && <div className="mb-1 font-semibold">Fixed fields that were the wrong way round:</div>}
                    <div className="flex items-start justify-between gap-2">
                      <ul className="space-y-0.5">{fixNote.map((c, i) => <li key={i}>✓ {c}</li>)}</ul>
                      <button onClick={() => { setFixNote(null); setFixUndo(null); }} aria-label="Dismiss">✕</button>
                    </div>
                    {fixUndo && (
                      <button
                        onClick={() => { change({ data: fixUndo }); setFixUndo(null); setFixNote(null); }}
                        className="mt-2 rounded-md bg-white px-2 py-1 font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
                      >
                        ↶ Undo these fixes
                      </button>
                    )}
                  </div>
                )}
                {SECTIONS.map((s) => {
                  const isOpen = openSection === s.id;
                  const n = count(s.id);
                  return (
                    <div key={s.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                      <button onClick={() => setOpenSection(isOpen ? "" : s.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                        <span>{s.icon}</span>
                        <span className="flex-1 font-semibold text-slate-800">{s.label}</span>
                        {n !== null && n > 0 && <span className="rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-500">{n}</span>}
                        <span className={`text-slate-400 transition ${isOpen ? "rotate-180" : ""}`}>⌄</span>
                      </button>
                      {isOpen && <div className="border-t border-slate-100 p-4">{body[s.id]}</div>}
                    </div>
                  );
                })}
                <CustomSections
                  sections={d.custom}
                  onChange={(v) => setData("custom", v)}
                  open={openSection}
                  setOpen={setOpenSection}
                />
                <p className="px-1 pt-2 text-xs text-slate-400">Empty sections are hidden on your CV automatically.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {(original === "pdf" || original === "docx") && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                    <div className="text-sm font-semibold text-indigo-900">🎨 Your uploaded CV&apos;s design</div>
                    <p className="mt-1 text-xs text-indigo-800">
                      {d.design
                        ? "We read the fonts, colours, text sizes, header, sidebar, heading lines and layout from your file. The “My style” template uses them — fine-tune everything below, add sections, or switch templates anytime."
                        : "Read the colours, text sizes, shapes, lines and layout from your uploaded file and use them as a template."}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button onClick={readDesign} disabled={designState === "reading"} className="btn-primary px-3 py-1.5 text-xs">
                        {designState === "reading" ? "Reading design…" : d.design ? "Read design again" : "Use my CV's design"}
                      </button>
                      {d.design && doc.template !== "mystyle" && (
                        <button onClick={() => change({ template: "mystyle", accent: d.design!.heading })} className="btn-ghost px-3 py-1.5 text-xs ring-1 ring-indigo-200">
                          Switch back to my style
                        </button>
                      )}
                      {designState === "error" && <span className="text-xs text-red-600">Couldn&apos;t read the design from this file.</span>}
                    </div>
                    {d.design && (
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                        {[d.design.header && "header band", d.design.sidebar && `${d.design.sidebar.side} sidebar`, d.design.headingRule && "heading lines", `${d.design.font} font`, `name ${Math.round(d.design.sizes.name)}px`, `text ${d.design.sizes.body}px`]
                          .filter(Boolean)
                          .map((x) => <span key={String(x)} className="rounded bg-white px-1.5 py-0.5 ring-1 ring-indigo-100">{x}</span>)}
                        {[d.design.heading, d.design.sub, d.design.text, d.design.header?.color, d.design.sidebar?.color].filter(Boolean).map((c, i) => (
                          <span key={i} title={c!} className="inline-block h-4 w-4 rounded-full ring-1 ring-slate-300" style={{ background: c! }} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {!(original === "pdf" || original === "docx") && !d.design && (
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-sm font-semibold text-slate-800">🎨 Design your own style</div>
                    <p className="mt-1 text-xs text-slate-500">Pick fonts, colours, sizes, header band, sidebar and section layout yourself.</p>
                    <button
                      onClick={() => {
                        const design = { ...DEFAULT_DESIGN, heading: doc.accent, headingRule: { color: doc.accent, thickness: 2 } };
                        change({ data: { ...d, design }, template: "mystyle" });
                      }}
                      className="btn-primary mt-3 px-3 py-1.5 text-xs"
                    >
                      Start my own style
                    </button>
                  </div>
                )}
                {d.design && doc.template === "mystyle" && (
                  <StyleEditor
                    design={d.design}
                    original={d.designOriginal}
                    onChange={(design, accent) => change({ data: { ...latest.current.data, design }, ...(accent ? { accent } : {}) })}
                  />
                )}
                {d.design && doc.template !== "mystyle" && !(original === "pdf" || original === "docx") && (
                  <button onClick={() => change({ template: "mystyle", accent: d.design!.heading })} className="btn-ghost w-full text-xs ring-1 ring-slate-200">
                    🎨 Back to my own style
                  </button>
                )}
                <div>
                  <div className="label">Colour</div>
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENTS.map((c) => (
                      <button
                        key={c}
                        aria-label={`Colour ${c}`}
                        onClick={() => setAccent(c)}
                        className={`h-8 w-8 rounded-full ring-offset-2 transition ${doc.accent.toLowerCase() === c ? "ring-2 ring-slate-900" : "hover:scale-110"}`}
                        style={{ background: c }}
                      />
                    ))}
                    <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-full border-2 border-dashed border-slate-300" title="Custom colour">
                      <input type="color" value={doc.accent} onChange={(e) => setAccent(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                      <span className="grid h-full w-full place-items-center text-xs text-slate-400">+</span>
                    </label>
                  </div>
                </div>
                <div>
                  <div className="label">Template — currently {meta.name}</div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {TEMPLATES.filter((t) => !t.fromUpload || d.design).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => change({ template: t.id })}
                        className={`overflow-hidden rounded-lg border-2 bg-white text-left transition ${doc.template === t.id ? "border-indigo-600 shadow-md" : "border-transparent hover:border-slate-300"}`}
                      >
                        <TemplateThumb template={t.id} accent={doc.accent} data={d} />
                        <div className="flex items-center justify-between px-2 py-1.5 text-xs font-semibold text-slate-700">
                          {t.name}
                          {t.photo && <span className="text-[9px] text-slate-400">PHOTO</span>}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Right: live preview */}
        <main className={`${mobileView === "preview" ? "flex" : "hidden"} min-w-0 flex-1 flex-col lg:flex`}>
          {original && (
            <div className="no-print flex items-center justify-center gap-3 border-b border-slate-200 bg-white px-4 py-2">
              <div className="flex rounded-lg bg-slate-100 p-0.5">
                {([
                  ["original", "📄 Original file"],
                  ["design", "✨ New design (editable)"],
                ] as const).map(([v, label]) => (
                  <button
                    key={v}
                    onClick={() => setRightView(v)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${rightView === v ? "bg-white text-indigo-700 shadow" : "text-slate-500 hover:text-slate-800"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {original !== "html" && (
                <Link href={`/edit-original/${initial.id}`} onClick={() => persist(true)} className="btn-primary px-3 py-1.5 text-xs">
                  ✏️ Edit the original file
                </Link>
              )}
              {rightView === "original" && (
                <a href={`/api/resumes/${initial.id}/original`} target="_blank" className="text-xs font-semibold text-indigo-600 hover:underline">
                  Open in new tab ↗
                </a>
              )}
            </div>
          )}
          {original && rightView === "original" ? (
            <div className="min-h-0 flex-1 bg-slate-200">
              <iframe
                key={initial.id}
                title="Your uploaded CV"
                src={`/api/resumes/${initial.id}/original${original === "pdf" ? "#view=FitH" : ""}`}
                className="h-full w-full border-0"
                // Word/text are shown as inert documents; PDFs need the browser's own viewer.
                {...(original === "pdf" ? {} : { sandbox: "" })}
              />
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-8">
              <div className="mx-auto max-w-[794px] bg-white shadow-xl">
                <ScaledResume template={doc.template} data={d} accent={doc.accent} showPageBreaks />
              </div>
              <p className="mx-auto mt-3 max-w-[794px] text-center text-xs text-slate-400">
                Red dashed lines show where a new A4 page starts in the PDF.
                {original && " Your original file stays unchanged — edits apply to this new design."}
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
