"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function PrintToolbar({ title, id }: { title: string; id: string }) {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("auto")) {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, []);

  return (
    <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-300 bg-white px-6 py-3">
      <div className="min-w-0">
        <div className="truncate font-semibold">{title}</div>
        <div className="text-xs text-slate-500">
          In the print dialog choose <b>Save as PDF</b>, paper <b>A4</b>, margins <b>None</b>, and turn on <b>Background graphics</b>.
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Link href={`/editor/${id}`} className="btn-outline">Back to editor</Link>
        <button onClick={() => window.print()} className="btn-primary">Download PDF</button>
      </div>
    </div>
  );
}
