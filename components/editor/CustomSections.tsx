"use client";

import { useState } from "react";
import ListSection from "./ListSection";
import { uid, type CustomItem, type CustomSection } from "@/lib/types";

const SUGGESTIONS = ["Awards", "Volunteering", "Publications", "Courses", "Achievements", "Memberships", "Conferences", "Leadership"];

/** Sections the user adds themselves; each has a name and a list of entries. */
export default function CustomSections({
  sections,
  onChange,
  open,
  setOpen,
}: {
  sections: CustomSection[];
  onChange: (s: CustomSection[]) => void;
  open: string;
  setOpen: (id: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  const update = (id: string, patch: Partial<CustomSection>) => onChange(sections.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const add = (title: string) => {
    const t = title.trim();
    if (!t) return;
    const s: CustomSection = { id: uid(), title: t, items: [{ id: uid(), title: "", subtitle: "", date: "", description: "" }] };
    onChange([...sections, s]);
    setOpen(`custom:${s.id}`);
    setAdding(false);
    setName("");
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= sections.length) return;
    const next = [...sections];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <>
      {sections.map((s, i) => {
        const key = `custom:${s.id}`;
        const isOpen = open === key;
        return (
          <div key={s.id} className="overflow-hidden rounded-xl border border-indigo-200 bg-white shadow-sm">
            <div className="flex items-center gap-2 px-4 py-3">
              <button onClick={() => setOpen(isOpen ? "" : key)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span>➕</span>
                <span className="truncate font-semibold text-slate-800">{s.title || "Untitled section"}</span>
                {s.items.length > 0 && <span className="rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-500">{s.items.length}</span>}
              </button>
              <button title="Move up" onClick={() => move(i, -1)} disabled={i === 0} className="rounded px-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30">↑</button>
              <button title="Move down" onClick={() => move(i, 1)} disabled={i === sections.length - 1} className="rounded px-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30">↓</button>
              <span className={`text-slate-400 transition ${isOpen ? "rotate-180" : ""}`}>⌄</span>
            </div>
            {isOpen && (
              <div className="space-y-3 border-t border-slate-100 p-4">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="label" htmlFor={`t-${s.id}`}>Section name</label>
                    <input id={`t-${s.id}`} className="input" value={s.title} onChange={(e) => update(s.id, { title: e.target.value })} />
                  </div>
                  <button
                    onClick={() => confirm(`Remove the "${s.title || "untitled"}" section?`) && onChange(sections.filter((x) => x.id !== s.id))}
                    className="btn-ghost text-sm text-red-600 hover:bg-red-50"
                  >
                    Remove section
                  </button>
                </div>
                <ListSection<CustomItem>
                  items={s.items}
                  onChange={(items) => update(s.id, { items })}
                  addLabel="Add entry"
                  defaultOpen={s.items.length === 1 && !s.items[0].title && !s.items[0].description ? s.items[0].id : null}
                  itemTitle={(it) => [it.title, it.subtitle].filter(Boolean).join(" — ")}
                  blank={() => ({ title: "", subtitle: "", date: "", description: "" })}
                  fields={[
                    { key: "title", label: "Title", placeholder: "e.g. Best Graduating Student" },
                    { key: "subtitle", label: "Organisation / place (optional)" },
                    { key: "date", label: "Date (optional)", placeholder: "2023 or 2023-06" },
                    { key: "description", label: "Details (optional)", type: "textarea", placeholder: "One point per line — each line becomes a bullet" },
                  ]}
                />
              </div>
            )}
          </div>
        );
      })}

      {adding ? (
        <div className="rounded-xl border-2 border-dashed border-indigo-300 bg-white p-4">
          <label className="label" htmlFor="new-section">New section name</label>
          <div className="flex gap-2">
            <input
              id="new-section"
              autoFocus
              className="input"
              placeholder="e.g. Awards"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add(name)}
            />
            <button onClick={() => add(name)} className="btn-primary">Add</button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {SUGGESTIONS.filter((x) => !sections.some((s) => s.title.toLowerCase() === x.toLowerCase())).map((x) => (
              <button key={x} onClick={() => add(x)} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-indigo-100 hover:text-indigo-700">
                + {x}
              </button>
            ))}
          </div>
          <button onClick={() => setAdding(false)} className="mt-3 text-xs text-slate-500 hover:underline">Cancel</button>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="w-full rounded-xl border-2 border-dashed border-slate-300 bg-white py-3 text-sm font-semibold text-slate-500 transition hover:border-indigo-400 hover:text-indigo-600">
          + Add a section (Awards, Volunteering, Publications…)
        </button>
      )}
    </>
  );
}
