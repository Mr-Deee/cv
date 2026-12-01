"use client";

import type { DesignProfile } from "@/lib/types";
import { DEFAULT_DESIGN } from "@/components/cv/styleTemplate";
import { loadPdfjs, readPage, type RGB } from "./pdfAreas";
import { matchFont } from "@/lib/fonts";

/**
 * Reads the design of an uploaded CV: page/header/sidebar colours and sizes, heading style and underline,
 * name/title/body/small text sizes and colours, font family, and which sections sit in the sidebar.
 */

const PAGE_W = 794;
const HEADINGS: [string, RegExp][] = [
  ["summary", /summary|profile|about|objective|statement|introduction/i],
  ["experience", /experience|employment|work history|career|history|internship|volunteer/i],
  ["education", /education|qualification|academic|studies/i],
  ["skills", /skill|competenc|expertise|strength|abilit|technolog|tools/i],
  ["languages", /language/i],
  ["certifications", /certif|licen|course|training|award|honou?r|achievement|accomplishment/i],
  ["projects", /project|publication|portfolio/i],
  ["references", /referen|referee/i],
  ["interests", /interest|hobb|activit/i],
  ["contact", /contact|details|personal info/i],
];
const HEADING_RE =
  /^(professional |personal |career |work |key |core |technical |relevant |academic |employment |job |educational |other )?(summary|profile|about( me)?|objective|experience|history|work history|employment( history)?|education|background|qualifications|skills|strengths|competencies|expertise|abilities|languages?|certifications?|certificates|licen[sc]es|courses|training|awards?|honou?rs|achievements|accomplishments|projects|publications|portfolio|volunteering|references|referees|interests|hobbies|activities|contact( details)?|details|personal (details|information))$/i;

const sectionKey = (t: string) => HEADINGS.find(([, re]) => re.test(t))?.[0] ?? null;
const isHeading = (t: string) => {
  const x = t.replace(/[:#*_]/g, "").trim();
  return x.length > 0 && x.length <= 40 && HEADING_RE.test(x);
};

/** 0–255 channel values → "#rrggbb". */
const hex = (c: number[]) => "#" + c.slice(0, 3).map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
/** 0–1 channel values (pdfAreas colours) → "#rrggbb". */
const hex01 = (c: RGB) => hex(c.map((v) => v * 255));
const dist = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const sat = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx === 0 ? 0 : (mx - mn) / mx;
};
const hexDist = (a: string, b: string) => {
  const p = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  return dist(p(a), p(b));
};

/** Weighted mode: the value with the largest total weight. */
function mode<T>(items: { v: T; w: number }[], key: (v: T) => string = String): T | null {
  const m = new Map<string, { v: T; w: number }>();
  for (const it of items) {
    const k = key(it.v);
    const e = m.get(k);
    if (e) e.w += it.w;
    else m.set(k, { v: it.v, w: it.w });
  }
  let best: { v: T; w: number } | null = null;
  m.forEach((e) => { if (!best || e.w > best.w) best = e; });
  return best ? (best as { v: T; w: number }).v : null;
}

export async function analyzePdfDesign(url: string): Promise<DesignProfile> {
  const pdfjs = await loadPdfjs();
  const pdf = await pdfjs.getDocument({ url, isEvalSupported: false }).promise;
  const p = await readPage(pdf, 1, PAGE_W);
  const W = p.canvas.width, H = p.canvas.height;
  const k = W / p.width; // canvas pixels per layout px
  const img = p.canvas.getContext("2d")!.getImageData(0, 0, W, H).data;
  const px = (x: number, y: number): number[] => {
    const o = (Math.min(H - 1, Math.max(0, Math.round(y * k))) * W + Math.min(W - 1, Math.max(0, Math.round(x * k)))) * 4;
    return [img[o], img[o + 1], img[o + 2]];
  };
  const pw = p.width, ph = p.height; // layout px (~794 x 1123)

  const dominant = (pts: [number, number][]) => {
    const m = new Map<number, { s: number[]; n: number }>();
    for (const [x, y] of pts) {
      const c = px(x, y);
      const q = ((c[0] >> 3) << 10) | ((c[1] >> 3) << 5) | (c[2] >> 3);
      const e = m.get(q) ?? { s: [0, 0, 0], n: 0 };
      e.s[0] += c[0]; e.s[1] += c[1]; e.s[2] += c[2]; e.n++;
      m.set(q, e);
    }
    let best: { s: number[]; n: number } | null = null;
    m.forEach((e) => { if (!best || e.n > best.n) best = e; });
    const b = (best as { s: number[]; n: number } | null) ?? { s: [255, 255, 255], n: 1 };
    return { color: b.s.map((v) => v / b.n), share: pts.length ? b.n / pts.length : 0 };
  };
  const grid = (x0: number, x1: number, y0: number, y1: number, step = 6) => {
    const pts: [number, number][] = [];
    for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) pts.push([x, y]);
    return pts;
  };
  const TOL = 40; // "different colour" for text and lines
  const BG_DIFF = 14; // a fill that differs from the page this much is a real shape (light grey sidebars count)
  const SAME = 12; // flat fills: pixels this close are the same colour

  const pageBg = dominant(grid(0, pw, 0, ph, 9)).color;

  // Sidebar: a vertical band of one colour along the left or right edge (measured in the lower half of the page).
  let sidebar: DesignProfile["sidebar"] = null;
  for (const side of ["left", "right"] as const) {
    const edgeX = side === "left" ? 3 : pw - 4;
    const ys: number[] = [];
    for (let y = ph * 0.4; y < ph * 0.95; y += 8) ys.push(y);
    const c = dominant(ys.map((y) => [edgeX, y] as [number, number]));
    if (c.share < 0.85 || dist(c.color, pageBg) < BG_DIFF) continue;
    const colMatch = (x: number) => ys.filter((y) => dist(px(x, y), c.color) < SAME).length / ys.length;
    let width = 0, misses = 0;
    for (let i = 0; i < pw * 0.6; i += 2) {
      const x = side === "left" ? i : pw - 1 - i;
      if (colMatch(x) > 0.55) { width = i + 2; misses = 0; } else if (++misses > 4) break;
    }
    if (width >= 100 && width <= pw * 0.5) {
      const topYs: number[] = [];
      for (let y = 4; y < ph * 0.1; y += 6) topYs.push(y);
      const full = topYs.filter((y) => dist(px(edgeX, y), c.color) < SAME).length / topYs.length > 0.8;
      sidebar = { side, color: hex(c.color), width: Math.round(width), text: "#222222", heading: "#222222", full };
      break;
    }
  }
  const inSidebar = (x: number) => !!sidebar && (sidebar.side === "left" ? x < sidebar.width : x > pw - sidebar.width);
  const mainX0 = sidebar?.full && sidebar.side === "left" ? sidebar.width : 0;
  const mainX1 = sidebar?.full && sidebar.side === "right" ? pw - sidebar.width : pw;

  // Header band: a full-width block of one colour at the top.
  let header: DesignProfile["header"] = null;
  {
    const xs: number[] = [];
    for (let x = mainX0 + 4; x < mainX1 - 4; x += 6) xs.push(x);
    const c = dominant(xs.map((x) => [x, 5] as [number, number]));
    if (c.share > 0.85 && dist(c.color, pageBg) >= BG_DIFF) {
      const rowMatch = (y: number) => xs.filter((x) => dist(px(x, y), c.color) < SAME).length / xs.length;
      let height = 0, misses = 0;
      for (let y = 0; y < ph * 0.45; y += 2) {
        if (rowMatch(y) > 0.5) { height = y + 2; misses = 0; } else if (++misses > 4) break;
      }
      if (height >= 40) header = { color: hex(c.color), height: Math.round(height) };
    }
  }
  const inHeader = (y: number) => !!header && y < header.height;

  // Text lines in layout px.
  const areas = p.areas.map((a) => {
    const [vx, vy] = p.toView(a.x, a.y);
    const size = a.size * p.scale;
    return { text: a.original, x: vx, top: vy - size * 0.92, base: vy, w: a.w * p.scale, size, bold: a.bold, font: a.font, fontName: a.fontName ?? "", color: hex01(a.color), len: a.original.length };
  });
  if (!areas.length) throw new Error("No text found in this PDF");

  const headingAreas = areas.filter((a) => isHeading(a.text));
  const topAreas = areas.filter((a) => a.top < ph * 0.35 && !isHeading(a.text) && !/@|\d{3}/.test(a.text));
  const nameA = topAreas.reduce((m, a) => (a.size > m.size ? a : m), topAreas[0] ?? areas[0]);
  const titleA = areas
    .filter((a) => a !== nameA && !isHeading(a.text) && a.top > nameA.top && a.top - nameA.base < nameA.size * 1.6 && Math.abs(a.x - nameA.x) < 120)
    .sort((a, b) => a.top - b.top)[0];
  const rest = areas.filter((a) => a !== nameA && a !== titleA && !headingAreas.includes(a));
  const mainRest = rest.filter((a) => !inSidebar(a.x) && !inHeader(a.top));
  const pool = mainRest.length ? mainRest : rest;

  const bodySize = mode(pool.map((a) => ({ v: Math.round(a.size * 2) / 2, w: a.len }))) ?? 13;
  const bodyAreas = pool.filter((a) => Math.abs(a.size - bodySize) < 0.8);
  const text = mode(bodyAreas.map((a) => ({ v: a.color, w: a.len }))) ?? "#222222";
  const smallAreas = pool.filter((a) => a.size < bodySize - 0.6);
  const small = smallAreas.length ? (mode(smallAreas.map((a) => ({ v: Math.round(a.size * 2) / 2, w: a.len }))) ?? bodySize - 1.5) : bodySize - 1.5;
  const muted = smallAreas.length ? (mode(smallAreas.map((a) => ({ v: a.color, w: a.len }))) ?? "#6b7280") : "#6b7280";

  const mainHeadings = headingAreas.filter((a) => !inSidebar(a.x) && !inHeader(a.top));
  const hPool = mainHeadings.length ? mainHeadings : headingAreas;
  const heading = mode(hPool.map((a) => ({ v: a.color, w: 1 }))) ?? DEFAULT_DESIGN.heading;
  const headingSize = mode(hPool.map((a) => ({ v: Math.round(a.size * 2) / 2, w: 1 }))) ?? bodySize + 1;
  const headingBold = hPool.length ? hPool.filter((a) => a.bold).length >= hPool.length / 2 : true;
  const headingUpper = hPool.length ? hPool.filter((a) => a.text === a.text.toUpperCase()).length >= hPool.length / 2 : true;

  const subCands = bodyAreas.filter((a) => hexDist(a.color, text) > 60 && sat(a.color) > 0.25);
  const sub = mode(subCands.map((a) => ({ v: a.color, w: a.len }))) ?? heading;

  // Line under headings: look just below each heading for a thin band of one colour.
  const rules: { color: string; thickness: number }[] = [];
  for (const h of hPool) {
    const x0 = h.x, x1 = Math.min(h.x + Math.max(h.w, 140), inSidebar(h.x) && sidebar ? (sidebar.side === "left" ? sidebar.width : pw) : pw - 10);
    const localBg = px(h.x - 4, h.top - 4);
    const xs: number[] = [];
    for (let x = x0; x < x1; x += 3) xs.push(x);
    // Walk down one canvas pixel at a time; the rule is the run of rows that are one colour across the width.
    const step = 1 / k;
    let run: { color: number[]; d: number }[] = [];
    for (let y = h.base + 1; y < h.base + 16; y += step) {
      const c = dominant(xs.map((x) => [x, y] as [number, number]));
      const d = dist(c.color, localBg);
      if (c.share > 0.75 && d > TOL) run.push({ color: c.color, d });
      else if (run.length) break;
    }
    if (run.length) {
      // The solid core of the line is the row most unlike the background (edges are anti-aliased).
      const core = run.reduce((m, r) => (r.d > m.d ? r : m), run[0]);
      const solid = run.filter((r) => r.d > core.d * 0.7).length;
      rules.push({ color: hex(core.color), thickness: Math.max(1, Math.round(solid * step)) });
    }
    run = [];
  }
  const headingRule = rules.length >= Math.max(1, hPool.length / 2) ? (mode(rules.map((r) => ({ v: r, w: 1 })), (r) => `${r.color}${r.thickness}`) ?? null) : null;

  if (sidebar) {
    const sideAreas = rest.filter((a) => inSidebar(a.x) && !inHeader(a.top));
    sidebar.text = mode(sideAreas.map((a) => ({ v: a.color, w: a.len }))) ?? (dist(pageBg, [0, 0, 0]) > 300 ? "#222222" : "#ffffff");
    const sideHeads = headingAreas.filter((a) => inSidebar(a.x));
    sidebar.heading = mode(sideHeads.map((a) => ({ v: a.color, w: 1 }))) ?? heading;
  }

  // Section placement & order.
  const sorted = [...headingAreas].sort((a, b) => a.top - b.top);
  const sideSections: string[] = [];
  const order: string[] = [];
  for (const h of sorted) {
    const key = sectionKey(h.text);
    if (!key || key === "contact") continue;
    const list = sidebar && inSidebar(h.x) ? sideSections : order;
    if (!list.includes(key) && !sideSections.includes(key) && !order.includes(key)) list.push(key);
  }
  const contactA = areas.find((a) => a.text.includes("@"));
  const contactIn: DesignProfile["contactIn"] = contactA ? (inHeader(contactA.top) ? "header" : inSidebar(contactA.x) ? "sidebar" : "top") : "top";

  const regionCenter = header || !sidebar ? (mainX0 + mainX1) / 2 : sidebar.side === "left" ? (sidebar.width + pw) / 2 : (pw - sidebar.width) / 2;
  const nameAlign = Math.abs(nameA.x + nameA.w / 2 - regionCenter) < 30 ? "center" : "left";
  const font = mode(areas.map((a) => ({ v: a.font, w: a.len }))) ?? "sans";
  // Closest named fonts for body text and for the name/headings.
  const bodyFontName = mode(bodyAreas.map((a) => ({ v: a.fontName, w: a.len }))) ?? "";
  const headFontName = mode([nameA, ...hPool].map((a) => ({ v: a.fontName, w: 1 }))) ?? bodyFontName;
  const headKind = (hPool[0] ?? nameA).font;

  return {
    source: "pdf",
    font,
    fontFamily: matchFont(bodyFontName, font),
    headingFamily: matchFont(headFontName, headKind),
    pageBg: hex(pageBg),
    text,
    muted,
    sub,
    heading,
    sizes: {
      name: Math.round(nameA.size * 10) / 10,
      title: titleA ? Math.round(titleA.size * 10) / 10 : Math.round(bodySize * 1.2),
      heading: headingSize,
      body: bodySize,
      small,
    },
    nameColor: nameA.color,
    titleColor: titleA?.color ?? sub,
    nameBold: nameA.bold,
    nameAlign,
    headingBold,
    headingUpper,
    headingRule,
    header,
    sidebar,
    contactIn,
    sideSections,
    order: order.length ? [...order, ...DEFAULT_DESIGN.order.filter((k) => !order.includes(k) && !sideSections.includes(k))] : DEFAULT_DESIGN.order,
  };
}

type Paragraph = { text: string; bold: boolean; size: number | null; color: string | null; align: string };

/** Word files: no shapes to measure, but fonts, sizes, colours and section order come from the paragraphs. */
export function analyzeDocxDesign(paragraphs: Paragraph[]): DesignProfile {
  const ps = paragraphs.filter((p) => p.text.trim());
  if (!ps.length) return { ...DEFAULT_DESIGN, source: "docx" };
  const pt = (n: number | null, d: number) => Math.round((n ?? d) * 1.333 * 10) / 10;
  const nameP = ps[0];
  const titleP = ps[1] && ps[1].text.length < 60 && !isHeading(ps[1].text) ? ps[1] : undefined;
  const heads = ps.filter((p) => isHeading(p.text));
  const body = ps.filter((p) => p !== nameP && p !== titleP && !heads.includes(p));
  const bodySize = mode(body.map((p) => ({ v: p.size ?? 11, w: p.text.length }))) ?? 11;
  const text = mode(body.filter((p) => (p.size ?? 11) === bodySize).map((p) => ({ v: p.color ?? "#222222", w: p.text.length }))) ?? "#222222";
  const smallPs = body.filter((p) => (p.size ?? 11) < bodySize);
  const heading = mode(heads.map((p) => ({ v: p.color ?? "#111111", w: 1 }))) ?? "#111111";
  const subC = body.filter((p) => p.color && hexDist(p.color, text) > 60 && sat(p.color) > 0.25);
  const order: string[] = [];
  for (const h of heads) {
    const key = sectionKey(h.text);
    if (key && key !== "contact" && !order.includes(key)) order.push(key);
  }
  return {
    ...DEFAULT_DESIGN,
    source: "docx",
    text,
    heading,
    sub: mode(subC.map((p) => ({ v: p.color!, w: p.text.length }))) ?? heading,
    muted: mode(smallPs.map((p) => ({ v: p.color ?? "#6b7280", w: p.text.length }))) ?? "#6b7280",
    sizes: {
      name: pt(nameP.size, 26),
      title: pt(titleP?.size ?? null, 14),
      heading: pt(mode(heads.map((p) => ({ v: p.size ?? 13, w: 1 }))), 13),
      body: pt(bodySize, 11),
      small: pt(mode(smallPs.map((p) => ({ v: p.size ?? 10, w: 1 }))), bodySize - 1),
    },
    // A white name in Word usually sat on a coloured band; keep it readable on a white page.
    nameColor: nameP.color && hexDist(nameP.color, "#ffffff") > 60 ? nameP.color : heading,
    titleColor: titleP?.color && hexDist(titleP.color, "#ffffff") > 200 ? titleP.color : heading,
    nameBold: nameP.bold,
    nameAlign: nameP.align === "center" ? "center" : "left",
    headingBold: heads.length ? heads.filter((h) => h.bold).length >= heads.length / 2 : true,
    headingUpper: heads.length ? heads.filter((h) => h.text === h.text.toUpperCase()).length >= heads.length / 2 : true,
    headingRule: null,
    order: order.length ? [...order, ...DEFAULT_DESIGN.order.filter((k) => !order.includes(k))] : DEFAULT_DESIGN.order,
  };
}
