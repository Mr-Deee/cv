"use client";

import { useState } from "react";
import type { DesignProfile } from "@/lib/types";
import { FONT_CHOICES } from "@/lib/fonts";

/** Fine-tune every part of the "My style" template: fonts, colours, sizes, header, sidebar, lines, sections. */

const SECTION_LABELS: Record<string, string> = {
  summary: "Profile",
  experience: "Experience",
  education: "Education",
  skills: "Skills",
  languages: "Languages",
  certifications: "Certifications",
  projects: "Projects",
  custom: "Your own sections",
  interests: "Interests",
  references: "References",
};
const ALL = Object.keys(SECTION_LABELS);

function Group({ title, children, open: initial = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-semibold text-slate-800">
        {title}
        <span className={`text-slate-400 transition ${open ? "rotate-180" : ""}`}>⌄</span>
      </button>
      {open && <div className="space-y-3 border-t border-slate-100 p-3">{children}</div>}
    </div>
  );
}

function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const safe = /^#[0-9a-f]{6}$/i.test(value) ? value : "#000000";
  return (
    <label className="flex items-center justify-between gap-2 text-xs text-slate-600">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-[10px] uppercase text-slate-400">{safe}</span>
        <input type="color" value={safe} onChange={(e) => onChange(e.target.value)} className="h-7 w-9 cursor-pointer rounded border border-slate-200 bg-white p-0.5" />
      </span>
    </label>
  );
}

function Slider({ label, value, min, max, step = 0.5, unit = "px", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="block text-xs text-slate-600">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="font-mono text-slate-400">{Math.round(value * 10) / 10}{unit}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-indigo-600" />
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-600">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
    </label>
  );
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs text-slate-600">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function FontSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-xs text-slate-600">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm">
        {(["sans", "serif", "mono"] as const).map((kind) => (
          <optgroup key={kind} label={kind === "sans" ? "Sans-serif" : kind === "serif" ? "Serif" : "Monospace"}>
            {FONT_CHOICES.filter((f) => f.kind === kind).map((f) => (
              <option key={f.id} value={f.id} style={{ fontFamily: f.stack }}>{f.label}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <span className="mt-1 block truncate text-base text-slate-800" style={{ fontFamily: FONT_CHOICES.find((f) => f.id === value)?.stack }}>
        Ama Mensah — Experience 2024
      </span>
    </label>
  );
}

export default function StyleEditor({
  design: s,
  original,
  onChange,
}: {
  design: DesignProfile;
  original: DesignProfile | null;
  /** accent is passed when the heading colour changes, so the colour picker stays in sync */
  onChange: (next: DesignProfile, accent?: string) => void;
}) {
  const set = (patch: Partial<DesignProfile>, accent?: string) => onChange({ ...s, ...patch }, accent);
  const sizes = (patch: Partial<DesignProfile["sizes"]>) => set({ sizes: { ...s.sizes, ...patch } });
  const defaultFont = s.font === "serif" ? "georgia" : s.font === "mono" ? "courier" : "helvetica";
  const bodyFont = s.fontFamily ?? defaultFont;
  const headFont = s.headingFamily ?? bodyFont;

  // Sections: main column (order) and sidebar (sideSections), with every section present exactly once.
  const side = s.sidebar ? s.sideSections.filter((k) => ALL.includes(k)) : [];
  const main = [...s.order.filter((k) => ALL.includes(k) && !side.includes(k))];
  for (const k of ALL) if (!main.includes(k) && !side.includes(k)) main.push(k);
  const moveIn = (list: string[], k: string, dir: -1 | 1) => {
    const i = list.indexOf(k), j = i + dir;
    if (j < 0 || j >= list.length) return list;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-800">✏️ Edit this style</div>
        {original && (
          <button onClick={() => confirm("Reset all style changes back to the design read from your file?") && onChange(original, original.heading)} className="text-xs font-semibold text-indigo-600 hover:underline">
            Reset to my file&apos;s design
          </button>
        )}
      </div>

      <Group title="Fonts" open>
        <FontSelect label="Name & headings" value={headFont} onChange={(v) => set({ headingFamily: v })} />
        <FontSelect label="Body text" value={bodyFont} onChange={(v) => set({ fontFamily: v })} />
        <Slider label="Line spacing" value={s.lineHeight ?? 1.45} min={1.1} max={2} step={0.05} unit="×" onChange={(v) => set({ lineHeight: v })} />
      </Group>

      <Group title="Colours">
        <Color label="Section headings" value={s.heading} onChange={(v) => set({ heading: v, headingRule: s.headingRule && s.headingRule.color === s.heading ? { ...s.headingRule, color: v } : s.headingRule }, v)} />
        <Color label="Name" value={s.nameColor} onChange={(v) => set({ nameColor: v })} />
        <Color label="Job title" value={s.titleColor} onChange={(v) => set({ titleColor: v })} />
        <Color label="Body text" value={s.text} onChange={(v) => set({ text: v })} />
        <Color label="Employer / school lines" value={s.sub} onChange={(v) => set({ sub: v })} />
        <Color label="Dates & small text" value={s.muted} onChange={(v) => set({ muted: v })} />
        <Color label="Page background" value={s.pageBg} onChange={(v) => set({ pageBg: v })} />
      </Group>

      <Group title="Text sizes">
        <Slider label="Name" value={s.sizes.name} min={18} max={60} onChange={(v) => sizes({ name: v })} />
        <Slider label="Job title" value={s.sizes.title} min={10} max={30} onChange={(v) => sizes({ title: v })} />
        <Slider label="Section headings" value={s.sizes.heading} min={9} max={26} onChange={(v) => sizes({ heading: v })} />
        <Slider label="Body text" value={s.sizes.body} min={9} max={18} onChange={(v) => sizes({ body: v })} />
        <Slider label="Dates & small text" value={s.sizes.small} min={8} max={16} onChange={(v) => sizes({ small: v })} />
      </Group>

      <Group title="Name & headings">
        <Toggle label="Bold name" checked={s.nameBold} onChange={(v) => set({ nameBold: v })} />
        <Choice label="Name alignment" value={s.nameAlign} options={[["left", "Left"], ["center", "Centre"]]} onChange={(v) => set({ nameAlign: v })} />
        <Slider label="Name letter spacing" value={s.nameSpacing ?? 0} min={-1} max={8} step={0.5} onChange={(v) => set({ nameSpacing: v })} />
        <Toggle label="Bold headings" checked={s.headingBold} onChange={(v) => set({ headingBold: v })} />
        <Toggle label="Headings in CAPITALS" checked={s.headingUpper} onChange={(v) => set({ headingUpper: v })} />
        <Slider label="Heading letter spacing" value={s.headingSpacing ?? (s.headingUpper ? 1 : 0)} min={0} max={6} step={0.5} onChange={(v) => set({ headingSpacing: v })} />
        <Toggle label="Line under headings" checked={!!s.headingRule} onChange={(v) => set({ headingRule: v ? { color: s.heading, thickness: 2 } : null })} />
        {s.headingRule && (
          <>
            <Color label="Line colour" value={s.headingRule.color} onChange={(v) => set({ headingRule: { ...s.headingRule!, color: v } })} />
            <Slider label="Line thickness" value={s.headingRule.thickness} min={1} max={6} step={1} onChange={(v) => set({ headingRule: { ...s.headingRule!, thickness: v } })} />
          </>
        )}
      </Group>

      <Group title="Header band">
        <Toggle label="Coloured band at the top" checked={!!s.header} onChange={(v) => set({ header: v ? { color: s.heading, height: 130 } : null, ...(v && s.nameColor === "#111827" ? { nameColor: "#ffffff", titleColor: "#e0e7ff" } : {}), ...(!v && s.contactIn === "header" ? { contactIn: "top" } : {}) })} />
        {s.header && (
          <>
            <Color label="Band colour" value={s.header.color} onChange={(v) => set({ header: { ...s.header!, color: v } })} />
            <Slider label="Band height" value={s.header.height} min={60} max={320} step={2} onChange={(v) => set({ header: { ...s.header!, height: v } })} />
          </>
        )}
      </Group>

      <Group title="Sidebar">
        <Toggle
          label="Side column"
          checked={!!s.sidebar}
          onChange={(v) =>
            set(
              v
                ? { sidebar: { side: "left", color: "#f1f5f9", width: 250, text: s.text, heading: s.heading, full: false }, sideSections: s.sideSections.length ? s.sideSections : ["skills", "languages", "interests"] }
                : { sidebar: null, ...(s.contactIn === "sidebar" ? { contactIn: "top" } : {}) }
            )
          }
        />
        {s.sidebar && (
          <>
            <Choice label="Side" value={s.sidebar.side} options={[["left", "Left"], ["right", "Right"]]} onChange={(v) => set({ sidebar: { ...s.sidebar!, side: v } })} />
            <Slider label="Width" value={s.sidebar.width} min={150} max={380} step={2} onChange={(v) => set({ sidebar: { ...s.sidebar!, width: v } })} />
            <Toggle label="Full page height (beside the header)" checked={s.sidebar.full} onChange={(v) => set({ sidebar: { ...s.sidebar!, full: v } })} />
            <Color label="Background" value={s.sidebar.color} onChange={(v) => set({ sidebar: { ...s.sidebar!, color: v } })} />
            <Color label="Text" value={s.sidebar.text} onChange={(v) => set({ sidebar: { ...s.sidebar!, text: v } })} />
            <Color label="Headings" value={s.sidebar.heading} onChange={(v) => set({ sidebar: { ...s.sidebar!, heading: v } })} />
          </>
        )}
      </Group>

      <Group title="Sections & layout">
        <Choice
          label="Contact details"
          value={s.contactIn}
          options={[["top", "Under the name"], ...(s.header ? ([["header", "In the header band"]] as [DesignProfile["contactIn"], string][]) : []), ...(s.sidebar ? ([["sidebar", "In the sidebar"]] as [DesignProfile["contactIn"], string][]) : [])]}
          onChange={(v) => set({ contactIn: v })}
        />
        {[
          ["Main column", main, false] as const,
          ...(s.sidebar ? ([["Sidebar", side, true]] as const) : []),
        ].map(([title, list, isSide]) => (
          <div key={title}>
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{title}</div>
            {list.length === 0 && <div className="text-xs text-slate-400">No sections here.</div>}
            {list.map((k, i) => (
              <div key={k} className="flex items-center gap-1 rounded px-1 py-0.5 text-xs text-slate-700 hover:bg-slate-50">
                <span className="flex-1">{SECTION_LABELS[k]}</span>
                <button title="Move up" disabled={i === 0} onClick={() => set(isSide ? { sideSections: moveIn(side, k, -1) } : { order: moveIn(main, k, -1) })} className="rounded px-1 text-slate-400 hover:bg-slate-200 disabled:opacity-30">↑</button>
                <button title="Move down" disabled={i === list.length - 1} onClick={() => set(isSide ? { sideSections: moveIn(side, k, 1) } : { order: moveIn(main, k, 1) })} className="rounded px-1 text-slate-400 hover:bg-slate-200 disabled:opacity-30">↓</button>
                {s.sidebar && (
                  <button
                    onClick={() =>
                      set(isSide ? { sideSections: side.filter((x) => x !== k), order: [...main, k] } : { sideSections: [...side, k], order: main.filter((x) => x !== k) })
                    }
                    className="rounded px-1.5 text-[10px] font-semibold text-indigo-600 hover:bg-indigo-50"
                  >
                    {isSide ? "→ main" : "→ sidebar"}
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
      </Group>

      <Group title="Spacing & photo">
        <Slider label="Space between sections" value={s.sectionGap ?? 16} min={6} max={40} step={1} onChange={(v) => set({ sectionGap: v })} />
        <Choice label="Photo shape" value={s.photoShape ?? "circle"} options={[["circle", "Circle"], ["rounded", "Rounded square"], ["square", "Square"]]} onChange={(v) => set({ photoShape: v })} />
      </Group>
    </div>
  );
}
