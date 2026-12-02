"use client";

import { useState } from "react";
import { uid } from "@/lib/types";

export type Field<T> = {
  key: keyof T & string;
  label: string;
  type?: "text" | "textarea" | "month" | "checkbox" | "level" | "select";
  placeholder?: string;
  full?: boolean; // span both columns
  options?: string[];
  hint?: string;
  disabledWhen?: (item: T) => boolean;
};

export default function ListSection<T extends { id: string }>({
  items,
  onChange,
  fields,
  blank,
  itemTitle,
  addLabel,
  defaultOpen = null,
  actions = [],
}: {
  items: T[];
  onChange: (items: T[]) => void;
  fields: Field<T>[];
  blank: () => Omit<T, "id">;
  itemTitle: (item: T) => string;
  addLabel: string;
  /** Item to show expanded when the list first appears. */
  defaultOpen?: string | null;
  /** Extra buttons shown in an open item, e.g. "⇄ Swap job title and employer". */
  actions?: { label: string; run: (item: T) => Partial<T> }[];
}) {
  const [open, setOpen] = useState<string | null>(defaultOpen);

  const update = (id: string, patch: Partial<T>) => onChange(items.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const add = () => {
    const item = { ...blank(), id: uid() } as T;
    onChange([...items, item]);
    setOpen(item.id);
  };

  return (
    <div className="space-y-2">
      {items.map((item, i) => {
        const isOpen = open === item.id;
        return (
          <div key={item.id} className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center gap-1 px-3 py-2">
              <button onClick={() => setOpen(isOpen ? null : item.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <span className={`text-xs text-slate-400 transition ${isOpen ? "rotate-90" : ""}`}>▶</span>
                <span className="truncate text-sm font-medium text-slate-800">{itemTitle(item) || <span className="text-slate-400">(untitled)</span>}</span>
              </button>
              <button title="Move up" onClick={() => move(i, -1)} disabled={i === 0} className="rounded px-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30">↑</button>
              <button title="Move down" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="rounded px-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30">↓</button>
              <button title="Remove" onClick={() => onChange(items.filter((x) => x.id !== item.id))} className="rounded px-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">✕</button>
            </div>
            {isOpen && (
              <div className="grid grid-cols-2 gap-3 border-t border-slate-100 p-3">
                {fields.map((f) => {
                  const v = item[f.key] as unknown;
                  const disabled = f.disabledWhen?.(item);
                  const id = `${item.id}-${f.key}`;
                  return (
                    <div key={f.key} className={f.full || f.type === "textarea" ? "col-span-2" : ""}>
                      {f.type === "checkbox" ? (
                        <label className="mt-5 flex items-center gap-2 text-sm text-slate-700">
                          <input type="checkbox" checked={!!v} onChange={(e) => update(item.id, { [f.key]: e.target.checked } as Partial<T>)} />
                          {f.label}
                        </label>
                      ) : (
                        <>
                          <label className="label" htmlFor={id}>{f.label}</label>
                          {f.type === "textarea" ? (
                            <textarea id={id} rows={4} className="input" placeholder={f.placeholder} value={String(v ?? "")} onChange={(e) => update(item.id, { [f.key]: e.target.value } as Partial<T>)} />
                          ) : f.type === "level" ? (
                            <div className="flex items-center gap-3">
                              <input id={id} type="range" min={1} max={5} value={Number(v) || 3} onChange={(e) => update(item.id, { [f.key]: Number(e.target.value) } as Partial<T>)} className="flex-1 accent-indigo-600" />
                              <span className="w-24 text-xs text-slate-500">{["", "Beginner", "Elementary", "Intermediate", "Advanced", "Expert"][Number(v) || 3]}</span>
                            </div>
                          ) : f.type === "select" ? (
                            <select id={id} className="input" value={String(v ?? "")} onChange={(e) => update(item.id, { [f.key]: e.target.value } as Partial<T>)}>
                              {f.options?.map((o) => <option key={o}>{o}</option>)}
                            </select>
                          ) : (
                            <input
                              id={id}
                              type={f.type === "month" ? "month" : "text"}
                              className="input disabled:bg-slate-50 disabled:text-slate-400"
                              disabled={disabled}
                              placeholder={f.placeholder}
                              value={String(v ?? "")}
                              onChange={(e) => update(item.id, { [f.key]: e.target.value } as Partial<T>)}
                            />
                          )}
                          {f.hint && <p className="mt-1 text-xs text-slate-400">{f.hint}</p>}
                        </>
                      )}
                    </div>
                  );
                })}
                {actions.length > 0 && (
                  <div className="col-span-2 flex flex-wrap gap-2 border-t border-slate-100 pt-2">
                    {actions.map((a) => (
                      <button key={a.label} onClick={() => update(item.id, a.run(item))} className="rounded-md px-2 py-1 text-xs font-semibold text-indigo-600 ring-1 ring-indigo-200 hover:bg-indigo-50">
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
      <button onClick={add} className="w-full rounded-lg border border-dashed border-slate-300 py-2 text-sm font-semibold text-indigo-600 hover:border-indigo-400 hover:bg-indigo-50">
        + {addLabel}
      </button>
    </div>
  );
}
