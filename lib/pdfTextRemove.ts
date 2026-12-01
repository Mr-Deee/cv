import "server-only";
import type { PDFDocument, PDFPage } from "pdf-lib";

/**
 * Removes text-drawing operators from a page's content stream at given positions, so edited lines are truly
 * replaced (not just hidden under a box) — copy/paste and recruiters' ATS software then only see the new text.
 *
 * Only the start position of each text-showing operator is tracked (text matrix × CTM). An operator is removed
 * when it starts on one of the target lines; text that continues a removed run without repositioning is removed
 * with it. Returns, per target, how many operators were removed (0 = not found; the caller covers it instead).
 */

export type RemoveTarget = { x: number; y: number; w: number; size: number };
type M = [number, number, number, number, number, number];
const I: M = [1, 0, 0, 1, 0, 0];
const mul = (a: M, b: M): M => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5],
];

const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set("()<>[]{}/%".split("").map((c) => c.charCodeAt(0)));
const NUM = /^[+-]?(\d+\.?\d*|\.\d+)$/;

type Op = { op: string; start: number; end: number; nums: number[] };

/** Tokenises a content stream into operators with their byte ranges (operands included). */
function parseOps(s: string): Op[] | null {
  const ops: Op[] = [];
  let i = 0, opStart = -1;
  let nums: number[] = [];
  const n = s.length;
  const mark = () => { if (opStart < 0) opStart = i; };
  while (i < n) {
    const c = s.charCodeAt(i);
    if (WS.has(c)) { i++; continue; }
    if (c === 37 /* % */) { while (i < n && s[i] !== "\n" && s[i] !== "\r") i++; continue; }
    if (c === 40 /* ( */) {
      mark();
      let depth = 0;
      for (; i < n; i++) {
        const ch = s[i];
        if (ch === "\\") { i++; continue; }
        if (ch === "(") depth++;
        else if (ch === ")" && --depth === 0) { i++; break; }
      }
      nums = [];
      continue;
    }
    if (c === 60 /* < */) {
      mark();
      if (s[i + 1] === "<") { i += 2; continue; }
      const close = s.indexOf(">", i);
      if (close < 0) return null;
      i = close + 1;
      nums = [];
      continue;
    }
    if (c === 62 /* > */) { i += s[i + 1] === ">" ? 2 : 1; continue; }
    if (c === 91 || c === 93 || c === 123 || c === 125) { mark(); i++; continue; }
    if (c === 47 /* / */) {
      mark();
      i++;
      while (i < n && !WS.has(s.charCodeAt(i)) && !DELIM.has(s.charCodeAt(i))) i++;
      continue;
    }
    // number or operator
    const from = i;
    while (i < n && !WS.has(s.charCodeAt(i)) && !DELIM.has(s.charCodeAt(i))) i++;
    const tok = s.slice(from, i);
    if (NUM.test(tok)) { if (opStart < 0) opStart = from; nums.push(Number(tok)); continue; }
    ops.push({ op: tok, start: opStart < 0 ? from : opStart, end: i, nums });
    opStart = -1;
    nums = [];
    if (tok === "ID") {
      // Inline image data: skip binary up to "EI".
      const m = /\sEI(?=[\s]|$)/g;
      m.lastIndex = i;
      const found = m.exec(s);
      if (!found) return null;
      i = found.index + found[0].length;
    }
  }
  return ops;
}

export async function removeTextAt(doc: PDFDocument, page: PDFPage, targets: RemoveTarget[]): Promise<number[]> {
  const removed = targets.map(() => 0);
  if (!targets.length) return removed;
  const { PDFArray, PDFName, PDFRawStream, decodePDFRawStream } = await import("pdf-lib");

  const contents = page.node.Contents();
  if (!contents) return removed;
  const streams = contents instanceof PDFArray ? contents.asArray().map((r) => doc.context.lookup(r)) : [contents];
  const parts: string[] = [];
  for (const st of streams) {
    if (!(st instanceof PDFRawStream)) return removed; // unexpected structure: leave page as is
    try {
      parts.push(Buffer.from(decodePDFRawStream(st).decode()).toString("latin1"));
    } catch {
      return removed; // unsupported compression
    }
  }
  const src = parts.join("\n");
  const ops = parseOps(src);
  if (!ops) return removed;

  const drop: [number, number][] = [];
  let ctm: M = I;
  const stack: M[] = [];
  let tm: M = I, tlm: M = I, leading = 0;
  let lastShowRemoved = -1; // target index of a removed show op on the current line, -1 if none
  let moved = true;

  const match = (): number => {
    const p = mul(tm, ctm);
    const x = p[4], y = p[5];
    return targets.findIndex((t) => Math.abs(y - t.y) <= Math.max(1, t.size * 0.35) && x >= t.x - 1.5 && x <= t.x + Math.max(t.w - 0.5, 1));
  };
  const nextLine = (tx: number, ty: number) => {
    tlm = mul([1, 0, 0, 1, tx, ty], tlm);
    tm = tlm;
    moved = true;
  };

  for (const o of ops) {
    const a = o.nums;
    switch (o.op) {
      case "q": stack.push(ctm); break;
      case "Q": ctm = stack.pop() ?? I; break;
      case "cm": if (a.length === 6) ctm = mul(a as M, ctm); break;
      case "BT": tm = tlm = I; moved = true; lastShowRemoved = -1; break;
      case "Tm": if (a.length === 6) { tm = tlm = a as M; moved = true; } break;
      case "Td": if (a.length === 2) nextLine(a[0], a[1]); break;
      case "TD": if (a.length === 2) { leading = -a[1]; nextLine(a[0], a[1]); } break;
      case "TL": if (a.length === 1) leading = a[0]; break;
      case "T*": nextLine(0, -leading); break;
      case "Tj": case "TJ": case "'": case '"': {
        if (o.op === "'" || o.op === '"') nextLine(0, -leading);
        let hit: number;
        if (moved) hit = match();
        else hit = lastShowRemoved; // continues the previous run on the same line
        if (hit >= 0) {
          drop.push([o.start, o.end]);
          removed[hit]++;
        }
        lastShowRemoved = hit;
        moved = false;
        break;
      }
    }
  }
  if (!drop.length) return removed;

  let out = "";
  let pos = 0;
  for (const [s, e] of drop) {
    out += src.slice(pos, s) + " ";
    pos = e;
  }
  out += src.slice(pos);
  const stream = doc.context.flateStream(Buffer.from(out, "latin1"));
  page.node.set(PDFName.of("Contents"), doc.context.register(stream));
  return removed;
}
