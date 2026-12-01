"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadPdfjs, readPage, type Area, type RGB, type RenderedPage } from "./pdfAreas";

/**
 * Edit the uploaded CV file itself, keeping its design.
 *  - PDF: every line of text is found and shown as an editable area on the real page.
 *  - Word: every paragraph is editable; the downloaded .docx keeps all original formatting.
 *  - Text: edited directly.
 */

type Kind = "pdf" | "docx" | "text";
type SaveState = "saved" | "saving" | "unsaved" | "error";

type PdfEdit = {
  key: string; page: number; x: number; y: number; w: number; h: number; size: number;
  font: "sans" | "serif" | "mono"; bold: boolean; italic: boolean; color: RGB; bg: RGB; original: string; text: string;
};

type Paragraph = {
  index: number; text: string; style: string; align: "left" | "center" | "right" | "both";
  bold: boolean; italic: boolean; size: number | null; color: string | null; list: boolean; table: boolean;
};

// ---------------------------------------------------------------------------------------------
// Shared shell: header, save status, autosave
// ---------------------------------------------------------------------------------------------

function useAutosave(id: string) {
  const [state, setState] = useState<SaveState>("saved");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<unknown>(null);

  const flush = useCallback(async () => {
    if (pending.current === null) return;
    const body = pending.current;
    pending.current = null;
    setState("saving");
    try {
      const res = await fetch(`/api/resumes/${id}/original/edits`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        keepalive: true,
      });
      if (!res.ok) throw new Error();
      setState(pending.current === null ? "saved" : "unsaved");
    } catch {
      pending.current = pending.current ?? body;
      setState("error");
    }
  }, [id]);

  const queue = useCallback(
    (body: unknown) => {
      pending.current = body;
      setState("unsaved");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [flush]
  );

  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener("beforeunload", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("beforeunload", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flush]);

  return { state, queue, flush };
}

export default function OriginalEditor({ id, title, kind }: { id: string; title: string; kind: Kind }) {
  const { state, queue, flush } = useAutosave(id);
  const [loaded, setLoaded] = useState<{ edits: { pdf?: PdfEdit[]; docx?: Record<string, string>; text?: string }; paragraphs?: Paragraph[]; text?: string } | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [changed, setChanged] = useState(0);

  useEffect(() => {
    fetch(`/api/resumes/${id}/original/edits`)
      .then((r) => r.json())
      .then((b) => setLoaded({ edits: b.edits ?? {}, paragraphs: b.paragraphs, text: b.text }));
  }, [id, resetKey]);

  async function resetAll() {
    if (!confirm("Undo all changes to the original file? Your uploaded file will be restored exactly as it was.")) return;
    await fetch(`/api/resumes/${id}/original/edits`, { method: "DELETE" });
    setLoaded(null);
    setChanged(0);
    setResetKey((k) => k + 1);
  }

  async function download() {
    await flush();
    window.location.href = `/api/resumes/${id}/original/download`;
  }

  return (
    <div className="flex h-screen flex-col bg-slate-100">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
        <Link href={`/editor/${id}`} onClick={() => flush()} className="btn-ghost px-2">← Back to editor</Link>
        <div className="min-w-0">
          <div className="truncate font-semibold text-slate-900">{title}</div>
          <div className="text-xs text-slate-500">Editing your original {kind === "pdf" ? "PDF" : kind === "docx" ? "Word file" : "text file"} — the design stays as it is</div>
        </div>
        <span className={`text-xs ${state === "error" ? "text-red-600" : "text-slate-400"}`}>
          {state === "saved" ? "✓ Saved" : state === "saving" ? "Saving…" : state === "error" ? "⚠ Not saved — check connection" : "Unsaved changes"}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {changed > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{changed} change{changed > 1 ? "s" : ""}</span>}
          <button onClick={resetAll} className="btn-ghost text-sm">Undo all</button>
          <button onClick={download} className="btn-primary">⬇ Download edited {kind === "pdf" ? "PDF" : kind === "docx" ? "Word file" : "file"}</button>
        </div>
      </header>
      {!loaded ? (
        <div className="grid flex-1 place-items-center text-slate-500">Finding editable areas…</div>
      ) : kind === "pdf" ? (
        <PdfEditor key={resetKey} id={id} initial={loaded.edits.pdf ?? []} onEdits={(e) => { setChanged(e.filter((x) => x.text !== x.original).length); queue({ pdf: e }); }} />
      ) : kind === "docx" ? (
        <DocxEditor key={resetKey} id={id} paragraphs={loaded.paragraphs ?? []} initial={loaded.edits.docx ?? {}} saved={state === "saved"} onEdits={(e) => { setChanged(Object.keys(e).length); queue({ docx: e }); }} />
      ) : (
        <TextEditor key={resetKey} original={loaded.text ?? ""} initial={loaded.edits.text} onEdit={(t, isChanged) => { setChanged(isChanged ? 1 : 0); queue({ text: t }); }} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------------------------

const CSS_FONT = { sans: "Helvetica, Arial, sans-serif", serif: "'Times New Roman', Times, serif", mono: "'Courier New', Courier, monospace" };
const css = (c: RGB) => `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;

function PdfEditor({ id, initial, onEdits }: { id: string; initial: PdfEdit[]; onEdits: (e: PdfEdit[]) => void }) {
  const [pages, setPages] = useState<RenderedPage[] | null>(null);
  const [err, setErr] = useState("");
  const [edits, setEdits] = useState<Map<string, PdfEdit>>(() => new Map(initial.map((e) => [e.key, e])));
  const [active, setActive] = useState<string | null>(null);
  const [showAreas, setShowAreas] = useState(true);
  const [filter, setFilter] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await loadPdfjs();
        const pdf = await pdfjs.getDocument({ url: `/api/resumes/${id}/original?pristine=1`, isEvalSupported: false }).promise;
        const width = Math.min(860, (scroller.current?.clientWidth ?? 900) - 48);
        const out: RenderedPage[] = [];
        for (let n = 1; n <= pdf.numPages; n++) out.push(await readPage(pdf, n, width));
        if (!cancelled) setPages(out);
      } catch (e) {
        console.error(e);
        if (!cancelled) setErr("This PDF couldn't be opened for editing (it may be protected or damaged).");
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  const allAreas = useMemo(() => pages?.flatMap((p) => p.areas) ?? [], [pages]);

  function setText(area: Area, text: string) {
    const next = new Map(edits);
    if (text === area.original) next.delete(area.key);
    else next.set(area.key, { ...area, ...(edits.get(area.key) ?? {}), text });
    setEdits(next);
    onEdits([...next.values()]);
  }

  function focusArea(key: string) {
    setActive(key);
    document.getElementById(`area-${key}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  if (err) return <div className="grid flex-1 place-items-center text-red-600">{err}</div>;
  if (!pages) return <div className="grid flex-1 place-items-center text-slate-500">Reading your PDF and finding editable text…</div>;

  const q = filter.trim().toLowerCase();
  const listed = allAreas.filter((a) => !q || a.original.toLowerCase().includes(q) || edits.get(a.key)?.text.toLowerCase().includes(q));

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="hidden w-[380px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-100 p-4">
          <div className="text-sm font-semibold text-slate-800">{allAreas.length} editable text areas found</div>
          <p className="mt-0.5 text-xs text-slate-500">
            Edit here, or click any text on the page. {edits.size > 0 && <b className="text-amber-700">{edits.size} changed.</b>}
          </p>
          <input className="input mt-3" placeholder="Search text…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={showAreas} onChange={(e) => setShowAreas(e.target.checked)} /> Outline editable areas on the page
          </label>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto p-3">
          {listed.map((a) => {
            const e = edits.get(a.key);
            return (
              <div key={a.key} className={`rounded-lg border p-1.5 ${active === a.key ? "border-indigo-400 bg-indigo-50" : e ? "border-amber-300 bg-amber-50" : "border-transparent hover:border-slate-200"}`}>
                <div className="flex items-center justify-between px-1 text-[10px] text-slate-400">
                  <span>Page {a.page}{a.bold ? " · bold" : ""}</span>
                  {e && (
                    <button className="font-semibold text-amber-700 hover:underline" onClick={() => setText(a, a.original)}>undo</button>
                  )}
                </div>
                <textarea
                  rows={1}
                  value={e?.text ?? a.original}
                  onFocus={() => focusArea(a.key)}
                  onChange={(ev) => setText(a, ev.target.value.replace(/\n/g, " "))}
                  className="w-full resize-none rounded border-0 bg-transparent px-1 py-0.5 text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-400"
                  style={{ fieldSizing: "content" } as React.CSSProperties}
                />
              </div>
            );
          })}
        </div>
      </aside>

      <div ref={scroller} className="min-w-0 flex-1 overflow-auto p-6">
        <p className="mx-auto mb-3 max-w-[860px] text-center text-xs text-slate-500">
          Click any text to change it. Edited text is redrawn in the same place and size; the closest standard font is used, so
          letter shapes may differ slightly from the original.
        </p>
        {pages.map((p) => (
          <PdfPage key={p.page} p={p} edits={edits} active={active} showAreas={showAreas} onActivate={setActive} onText={setText} />
        ))}
      </div>
    </div>
  );
}

function PdfPage({
  p, edits, active, showAreas, onActivate, onText,
}: {
  p: RenderedPage; edits: Map<string, PdfEdit>; active: string | null; showAreas: boolean;
  onActivate: (k: string | null) => void; onText: (a: Area, t: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (el && !el.contains(p.canvas)) el.prepend(p.canvas);
  }, [p.canvas]);

  return (
    <div className="relative mx-auto mb-6 bg-white shadow-xl" style={{ width: p.width, height: p.height }} ref={host}>
      {p.areas.map((a) => {
        const [vx, vy] = p.toView(a.x, a.y);
        const fs = a.size * p.scale;
        const e = edits.get(a.key);
        const isActive = active === a.key;
        const box: React.CSSProperties = {
          position: "absolute",
          left: vx - 2,
          top: vy - fs * 0.92,
          minWidth: a.w * p.scale + 4,
          height: fs * 1.24,
          lineHeight: `${fs * 1.24}px`,
          fontSize: fs,
          fontFamily: CSS_FONT[a.font],
          fontWeight: a.bold ? 700 : 400,
          fontStyle: a.italic ? "italic" : "normal",
          padding: "0 2px",
          whiteSpace: "pre",
          boxSizing: "border-box",
        };
        if (isActive) {
          return (
            <input
              id={`area-${a.key}`}
              key={a.key}
              autoFocus
              defaultValue={e?.text ?? a.original}
              onChange={(ev) => onText(a, ev.target.value)}
              onBlur={() => onActivate(null)}
              onKeyDown={(ev) => {
                if (ev.key === "Enter") (ev.target as HTMLInputElement).blur();
                if (ev.key === "Escape") { onText(a, e?.text ?? a.original); (ev.target as HTMLInputElement).blur(); }
              }}
              style={{ ...box, width: Math.max(a.w * p.scale + 40, ((e?.text ?? a.original).length + 4) * fs * 0.55), background: css(a.bg), color: css(a.color), outline: "2px solid #6366f1", border: 0, zIndex: 10 }}
            />
          );
        }
        return (
          <div
            id={`area-${a.key}`}
            key={a.key}
            role="button"
            tabIndex={0}
            title={e ? `Changed — was: ${a.original}` : "Click to edit"}
            onClick={() => onActivate(a.key)}
            onKeyDown={(ev) => ev.key === "Enter" && onActivate(a.key)}
            className="cursor-text rounded-sm transition hover:outline hover:outline-2 hover:outline-indigo-500"
            style={{
              ...box,
              // Edited text is painted over the original, like the downloaded PDF will be.
              background: e ? css(a.bg) : undefined,
              color: e ? css(a.color) : "transparent",
              outline: e ? "1.5px solid #f59e0b" : showAreas ? "1px dashed rgba(99,102,241,.45)" : undefined,
            }}
          >
            {e ? e.text : a.original}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Word
// ---------------------------------------------------------------------------------------------

function DocxEditor({
  id, paragraphs, initial, saved, onEdits,
}: { id: string; paragraphs: Paragraph[]; initial: Record<string, string>; saved: boolean; onEdits: (e: Record<string, string>) => void }) {
  const [edits, setEdits] = useState<Record<string, string>>(initial);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [previewKey, setPreviewKey] = useState(0);
  const editable = paragraphs.filter((p) => p.text.trim());

  function setText(p: Paragraph, text: string) {
    const next = { ...edits };
    if (text === p.text) delete next[p.index];
    else next[p.index] = text;
    setEdits(next);
    onEdits(next);
  }

  useEffect(() => {
    if (view === "preview" && saved) setPreviewKey((k) => k + 1);
  }, [view, saved]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-center gap-3 border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex rounded-lg bg-slate-100 p-0.5">
          {([["edit", "✏️ Edit text"], ["preview", "📄 Preview Word file"]] as const).map(([v, l]) => (
            <button key={v} onClick={() => setView(v)} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${view === v ? "bg-white text-indigo-700 shadow" : "text-slate-500"}`}>{l}</button>
          ))}
        </div>
        <span className="text-xs text-slate-500">{editable.length} editable paragraphs · {Object.keys(edits).length} changed</span>
      </div>
      {view === "preview" ? (
        <iframe key={previewKey} title="Word preview" sandbox="" src={`/api/resumes/${id}/original`} className="min-h-0 w-full flex-1 border-0 bg-slate-200" />
      ) : (
        <div className="min-h-0 flex-1 overflow-auto p-6">
          <p className="mx-auto mb-3 max-w-[794px] text-center text-xs text-slate-500">
            Every paragraph of your Word file is editable below. Only the words change — your downloaded .docx keeps its original fonts,
            styles and layout. (This edit view is a simplified look; use “Preview Word file” to see the real formatting.)
          </p>
          <div className="mx-auto max-w-[794px] bg-white px-14 py-12 shadow-xl" style={{ fontFamily: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif" }}>
            {paragraphs.map((p) => {
              if (!p.text.trim() && edits[p.index] === undefined) return <div key={p.index} className="h-3" />;
              const heading = /heading|title/i.test(p.style);
              const size = p.size ?? (heading ? (/title|1/.test(p.style) ? 22 : 16) : 11);
              const changed = edits[p.index] !== undefined;
              // Light text (e.g. white on a coloured band in the original) gets a dark backdrop so it stays readable.
              const light = !!p.color && (() => {
                const n = parseInt(p.color!.slice(1), 16);
                return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.8;
              })();
              return (
                <div key={p.index} className={`group relative ${p.list ? "pl-5" : ""} ${p.table ? "border-l-2 border-slate-100 pl-2" : ""}`}>
                  {p.list && <span className="absolute left-1 top-0 text-slate-500">•</span>}
                  <textarea
                    rows={1}
                    value={edits[p.index] ?? p.text}
                    onChange={(e) => setText(p, e.target.value)}
                    className={`block w-full resize-none rounded border-0 bg-transparent px-1 py-0.5 focus:outline-none focus:ring-2 focus:ring-indigo-400 ${changed ? "bg-amber-50 ring-1 ring-amber-300" : "hover:bg-indigo-50/60"}`}
                    style={{
                      fieldSizing: "content",
                      fontSize: `${size * 1.33}px`,
                      fontWeight: p.bold || heading ? 700 : 400,
                      fontStyle: p.italic ? "italic" : "normal",
                      color: p.color ?? "#111",
                      ...(light ? { background: "#1e293b" } : {}),
                      textAlign: p.align === "both" ? "justify" : p.align,
                      tabSize: 6,
                    } as React.CSSProperties}
                  />
                  {changed && (
                    <button onClick={() => setText(p, p.text)} className="absolute -right-12 top-1 text-[10px] font-semibold text-amber-700 hover:underline">undo</button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Plain text
// ---------------------------------------------------------------------------------------------

function TextEditor({ original, initial, onEdit }: { original: string; initial?: string; onEdit: (t: string, changed: boolean) => void }) {
  const [text, setText] = useState(initial ?? original);
  return (
    <div className="min-h-0 flex-1 overflow-auto p-6">
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); onEdit(e.target.value, e.target.value !== original); }}
        className="mx-auto block min-h-[1000px] w-full max-w-[794px] bg-white p-12 font-mono text-sm shadow-xl focus:outline-none"
      />
    </div>
  );
}
