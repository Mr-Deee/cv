"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import TemplateThumb from "./TemplateThumb";
import ImportCV from "./ImportCV";
import { useCreateResume } from "./useCreateResume";
import { DEFAULT_TEMPLATE, getTemplateMeta } from "@/lib/templateMeta";
import type { ResumeRecord } from "@/lib/types";

function timeAgo(sqliteUtc: string) {
  const t = new Date(sqliteUtc.replace(" ", "T") + "Z").getTime();
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export default function Dashboard({ initial }: { initial: ResumeRecord[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [menu, setMenu] = useState<string | null>(null);
  const { create, creating } = useCreateResume();

  async function duplicate(id: string) {
    setMenu(null);
    const res = await fetch(`/api/resumes/${id}/duplicate`, { method: "POST" });
    const body = await res.json();
    if (body.resume) setItems((xs) => [body.resume, ...xs]);
  }

  async function rename(r: ResumeRecord) {
    setMenu(null);
    const title = prompt("Rename CV", r.title)?.trim();
    if (!title) return;
    const res = await fetch(`/api/resumes/${r.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    const body = await res.json();
    if (body.resume) setItems((xs) => xs.map((x) => (x.id === r.id ? body.resume : x)));
  }

  async function remove(r: ResumeRecord) {
    setMenu(null);
    if (!confirm(`Delete "${r.title}"? This can't be undone.`)) return;
    await fetch(`/api/resumes/${r.id}`, { method: "DELETE" });
    setItems((xs) => xs.filter((x) => x.id !== r.id));
    router.refresh();
  }

  return (
    <div onClick={() => setMenu(null)}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My CVs</h1>
          <p className="mt-1 text-slate-500">
            {items.length === 0 ? "You haven't created a CV yet." : `${items.length} saved CV${items.length > 1 ? "s" : ""}. Click one to keep editing.`}
          </p>
        </div>
        <div className="flex items-start gap-2">
          <ImportCV />
          <Link href="/templates" className="btn-primary">+ New CV</Link>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <button
          onClick={() => create(DEFAULT_TEMPLATE)}
          disabled={!!creating}
          className="flex aspect-[794/1123] flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white text-slate-500 transition hover:border-indigo-400 hover:text-indigo-600"
        >
          <span className="text-4xl">+</span>
          <span className="mt-2 font-semibold">{creating ? "Creating…" : "Blank CV"}</span>
          <span className="text-xs">or pick a template above</span>
        </button>

        <ImportCV variant="card" />

        {items.map((r) => (
          <div key={r.id} className="group relative rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:shadow-lg">
            <Link href={`/editor/${r.id}`} className="block overflow-hidden rounded-lg border border-slate-100">
              <TemplateThumb template={r.template} accent={r.accent} data={r.data} />
            </Link>
            <div className="mt-3 flex items-start justify-between gap-2 px-1">
              <div className="min-w-0">
                <Link href={`/editor/${r.id}`} className="block truncate font-semibold text-slate-900 hover:text-indigo-600">
                  {r.title}
                </Link>
                <div className="text-xs text-slate-500">
                  {getTemplateMeta(r.template).name} · edited {timeAgo(r.updatedAt)}
                </div>
              </div>
              <div className="relative">
                <button
                  aria-label="More actions"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenu(menu === r.id ? null : r.id);
                  }}
                  className="rounded px-2 py-1 text-slate-500 hover:bg-slate-100"
                >
                  ⋯
                </button>
                {menu === r.id && (
                  <div onClick={(e) => e.stopPropagation()} className="absolute right-0 z-10 mt-1 w-40 overflow-hidden rounded-lg border border-slate-200 bg-white text-sm shadow-lg">
                    <Link href={`/editor/${r.id}`} className="block px-3 py-2 hover:bg-slate-50">Edit</Link>
                    <a href={`/print/${r.id}`} target="_blank" className="block px-3 py-2 hover:bg-slate-50">Download PDF</a>
                    <button onClick={() => rename(r)} className="block w-full px-3 py-2 text-left hover:bg-slate-50">Rename</button>
                    <button onClick={() => duplicate(r.id)} className="block w-full px-3 py-2 text-left hover:bg-slate-50">Duplicate</button>
                    <button onClick={() => remove(r)} className="block w-full px-3 py-2 text-left text-red-600 hover:bg-red-50">Delete</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
