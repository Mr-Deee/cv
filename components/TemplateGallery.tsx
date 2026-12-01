"use client";

import { useState } from "react";
import TemplateThumb from "./TemplateThumb";
import { GALLERY_TEMPLATES as TEMPLATES } from "@/lib/templateMeta";
import { useCreateResume } from "./useCreateResume";

const CATS = ["All", "Professional", "Modern", "Creative", "Simple", "Academic"] as const;

export default function TemplateGallery({ loggedIn }: { loggedIn: boolean }) {
  const [cat, setCat] = useState<(typeof CATS)[number]>("All");
  const { create, creating } = useCreateResume();
  const list = TEMPLATES.filter((t) => cat === "All" || t.category === cat);

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-2">
        {CATS.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${cat === c ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"}`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((t) => (
          <div key={t.id} className="group rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:shadow-lg">
            <div className="relative overflow-hidden rounded-lg border border-slate-100">
              <TemplateThumb template={t.id} />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/60 opacity-0 transition group-hover:opacity-100">
                <button onClick={() => create(t.id)} disabled={!!creating} className="btn-primary w-40">
                  {creating === t.id ? "Creating…" : loggedIn ? "Use template" : "Sign up to use"}
                </button>
                {loggedIn && (
                  <button onClick={() => create(t.id, true)} disabled={!!creating} className="btn w-40 bg-white text-slate-800 hover:bg-slate-100">
                    Start with sample text
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 flex items-start justify-between gap-2 px-1">
              <div>
                <div className="font-semibold text-slate-900">{t.name}</div>
                <div className="text-xs text-slate-500">{t.description}</div>
              </div>
              {t.photo && <span className="whitespace-nowrap rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">PHOTO</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
