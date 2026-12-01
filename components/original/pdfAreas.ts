"use client";

// PDF reading shared by the in-place editor and the design reader: renders a page to a canvas and finds
// every line of text with its position, size, font, colour and background colour.

export type RGB = [number, number, number];
export type Area = {
  key: string; page: number; x: number; y: number; w: number; h: number; size: number;
  font: "sans" | "serif" | "mono"; bold: boolean; italic: boolean; color: RGB; bg: RGB; original: string;
  /** Font name as embedded in the PDF (e.g. "ABCDEF+Garamond-Bold"); only used to read the design. */
  fontName?: string;
};

type PdfjsModule = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<PdfjsModule> | null = null;
export function loadPdfjs() {
  pdfjsPromise ??= (import("pdfjs-dist/legacy/build/pdf.mjs") as unknown as Promise<PdfjsModule>).then((m) => {
    m.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    return m;
  });
  return pdfjsPromise;
}


export type RenderedPage = { page: number; width: number; height: number; scale: number; canvas: HTMLCanvasElement; areas: Area[]; toView: (x: number, y: number) => [number, number] };

/** Reads one page: draws it on a canvas and turns its text into editable line areas. */
export async function readPage(pdf: import("pdfjs-dist").PDFDocumentProxy, n: number, targetWidth: number): Promise<RenderedPage> {
  const page = await pdf.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(1.6, targetWidth / base.width);
  const viewport = page.getViewport({ scale });
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width * dpr);
  canvas.height = Math.floor(viewport.height * dpr);
  canvas.style.width = `${viewport.width}px`;
  canvas.style.height = `${viewport.height}px`;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  await page.render({ canvasContext: ctx, viewport, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined }).promise;

  const content = await page.getTextContent();
  type Item = { str: string; x: number; y: number; w: number; size: number; fontName: string };
  const items: Item[] = [];
  for (const raw of content.items) {
    if (!("str" in raw) || !raw.str) continue;
    const t = raw.transform as number[];
    const size = Math.hypot(t[2], t[3]) || raw.height || 10;
    items.push({ str: raw.str, x: t[4], y: t[5], w: raw.width, size, fontName: raw.fontName });
  }
  items.sort((a, b) => b.y - a.y || a.x - b.x);

  // Rows (same baseline), then split rows into separate areas at large horizontal gaps (columns).
  const rows: Item[][] = [];
  for (const it of items) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row[0].y - it.y) <= Math.max(1.5, it.size * 0.35)) row.push(it);
    else rows.push([it]);
  }
  const groups: Item[][] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    let cur: Item[] = [];
    for (const it of row) {
      const last = cur[cur.length - 1];
      if (last && it.x - (last.x + last.w) > Math.max(it.size * 1.8, 14)) {
        groups.push(cur);
        cur = [];
      }
      cur.push(it);
    }
    if (cur.length) groups.push(cur);
  }

  const fontInfo = (fontName: string) => {
    let real = "";
    try {
      real = (page.commonObjs.get(fontName) as { name?: string })?.name ?? "";
    } catch {
      /* font not resolved */
    }
    const family = (content.styles as Record<string, { fontFamily?: string }>)[fontName]?.fontFamily ?? "sans-serif";
    const font: Area["font"] = /courier|mono/i.test(real) || family === "monospace"
      ? "mono"
      : /times|serif|georgia|garamond|cambria|roman|book|minion|palatino/i.test(real) && !/sans/i.test(real)
        ? "serif"
        : family === "serif" && !real ? "serif" : "sans";
    return { font, real, bold: /bold|black|heavy|semibold|demi/i.test(real), italic: /italic|oblique/i.test(real) };
  };

  const toView = (x: number, y: number) => viewport.convertToViewportPoint(x, y) as [number, number];
  const areas: Area[] = [];
  groups.forEach((g, i) => {
    let text = "";
    let lastEnd: number | null = null;
    for (const it of g) {
      if (lastEnd !== null && it.x - lastEnd > it.size * 0.2 && !text.endsWith(" ") && !it.str.startsWith(" ")) text += " ";
      text += it.str;
      lastEnd = it.x + it.w;
    }
    text = text.replace(/\s+/g, " ").trim();
    if (!text) return;
    const size = Math.max(...g.map((it) => it.size));
    const first = g[0];
    const last = g[g.length - 1];
    const w = last.x + last.w - first.x;
    const { font, real, bold, italic } = fontInfo(first.fontName);
    const [vx, vy] = toView(first.x, first.y);
    const { bg, color } = sampleColors(ctx, dpr, vx, vy - size * scale * 0.92, w * scale, size * scale * 1.2);
    areas.push({ key: `${n}:${i}`, page: n, x: first.x, y: first.y, w, h: size, size, font, bold, italic, color, bg, original: text, fontName: real });
  });

  return { page: n, width: viewport.width, height: viewport.height, scale, canvas, areas, toView };
}

/** Background = most common colour just around the box; text colour = the pixel inside most unlike it. */
export function sampleColors(ctx: CanvasRenderingContext2D, dpr: number, x: number, y: number, w: number, h: number): { bg: RGB; color: RGB } {
  const X = Math.max(0, Math.floor(x * dpr) - 3), Y = Math.max(0, Math.floor(y * dpr) - 3);
  const W = Math.max(4, Math.min(ctx.canvas.width - X, Math.ceil(w * dpr) + 6)), H = Math.max(4, Math.min(ctx.canvas.height - Y, Math.ceil(h * dpr) + 6));
  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(X, Y, W, H).data;
  } catch {
    return { bg: [1, 1, 1], color: [0, 0, 0] };
  }
  // Bucket the ring's pixels by colour, then average the real pixels of the most common bucket.
  const buckets = new Map<number, [number, number, number, number]>();
  const at = (px: number, py: number) => (py * W + px) * 4;
  for (let px = 0; px < W; px++) for (const py of [0, 1, H - 2, H - 1]) {
    const o = at(px, py);
    const q = ((data[o] >> 3) << 10) | ((data[o + 1] >> 3) << 5) | (data[o + 2] >> 3);
    const b = buckets.get(q) ?? [0, 0, 0, 0];
    b[0] += data[o]; b[1] += data[o + 1]; b[2] += data[o + 2]; b[3]++;
    buckets.set(q, b);
  }
  let top: [number, number, number, number] | null = null;
  buckets.forEach((b) => { if (!top || b[3] > top[3]) top = b; });
  const t = top ?? [255, 255, 255, 1];
  const bg: RGB = [t[0] / t[3] / 255, t[1] / t[3] / 255, t[2] / t[3] / 255];
  // Snap near-white to pure white so covers don't look grey.
  if (bg.every((v) => v > 0.94)) bg.splice(0, 3, 1, 1, 1);
  let far = -1, color: RGB = bg[0] + bg[1] + bg[2] > 1.5 ? [0, 0, 0] : [1, 1, 1];
  for (let py = 3; py < H - 3; py++) for (let px = 3; px < W - 3; px++) {
    const o = at(px, py);
    const d = Math.abs(data[o] / 255 - bg[0]) + Math.abs(data[o + 1] / 255 - bg[1]) + Math.abs(data[o + 2] / 255 - bg[2]);
    if (d > far) { far = d; color = [data[o] / 255, data[o + 1] / 255, data[o + 2] / 255]; }
  }
  return { bg, color };
}

