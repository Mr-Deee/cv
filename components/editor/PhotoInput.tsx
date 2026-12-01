"use client";

import { useRef, useState } from "react";

/** Reads an image, crops it square and shrinks it to 400px JPEG so it stays small in the database. */
async function toSquareDataUrl(file: File, size = 400): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function PhotoInput({ value, onChange, supported }: { value: string; onChange: (v: string) => void; supported: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState("");
  return (
    <div className="flex items-center gap-4">
      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 text-xs text-slate-400">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : "Photo"}
      </div>
      <div>
        <div className="flex gap-2">
          <button type="button" onClick={() => ref.current?.click()} className="btn-outline py-1.5 text-xs">
            {value ? "Change photo" : "Upload photo"}
          </button>
          {value && (
            <button type="button" onClick={() => onChange("")} className="btn-ghost py-1.5 text-xs text-red-600">
              Remove
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {err || (supported ? "Optional. JPG or PNG." : "This template doesn't show a photo — pick one marked PHOTO in Design.")}
        </p>
        <input
          ref={ref}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (f.size > 15 * 1024 * 1024) return setErr("That image is too large (max 15 MB).");
            try {
              setErr("");
              onChange(await toSquareDataUrl(f));
            } catch {
              setErr("Couldn't read that image.");
            }
          }}
        />
      </div>
    </div>
  );
}
