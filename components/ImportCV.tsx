"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const ACCEPT = ".pdf,.docx,.txt,.md,.rtf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

/** Upload an existing CV (PDF / Word / text); it is converted into an editable CV and opened in the editor. */
export default function ImportCV({ variant = "button", loggedIn = true }: { variant?: "button" | "card"; loggedIn?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!loggedIn) return router.push("/signup?next=/dashboard");
    setErr("");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/resumes/import", { method: "POST", body: fd });
      if (res.status === 401) return router.push("/login?next=/dashboard");
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.resume) throw new Error(body.error || "Upload failed");
      router.push(`/editor/${body.resume.id}?imported=${body.method ?? "basic"}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
      setBusy(false);
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  const picker = (
    <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
  );

  if (variant === "card") {
    return (
      <div
        onClick={() => !busy && (loggedIn ? input.current?.click() : router.push("/signup?next=/dashboard"))}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files?.[0]); }}
        role="button"
        tabIndex={0}
        className={`flex aspect-[794/1123] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${drag ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-slate-300 bg-white text-slate-500 hover:border-indigo-400 hover:text-indigo-600"}`}
      >
        {picker}
        <span className="text-4xl">{busy ? "⏳" : "⬆"}</span>
        <span className="mt-2 font-semibold">{busy ? "Reading your CV…" : "Upload existing CV"}</span>
        <span className="text-xs">PDF, Word (.docx) or text — drop it here or click</span>
        {err && <span className="mt-3 rounded bg-red-50 px-2 py-1 text-xs text-red-600">{err}</span>}
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-end">
      {picker}
      <button onClick={() => input.current?.click()} disabled={busy} className="btn-ghost ring-1 ring-slate-200">
        {busy ? "Reading your CV…" : "⬆ Upload CV"}
      </button>
      {err && <span className="mt-1 max-w-xs text-right text-xs text-red-600">{err}</span>}
    </div>
  );
}
