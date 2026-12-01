import "server-only";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

// Original uploaded files, kept so the editor can show — and edit — the CV exactly as it was uploaded.
//   data/originals/<resumeId>.pdf | .docx | .txt     the untouched upload (never modified)
//   data/originals/<resumeId>.edits.json             the user's in-place edits (applied on the fly)
//   data/originals/<resumeId>.html                   (older uploads only: a read-only Word preview)
const DIR = path.join(process.env.CVPRO_DATA_DIR || path.join(process.cwd(), "data"), "originals");

export type OriginalKind = "pdf" | "docx" | "text" | "html";
const EXT: Record<OriginalKind, string> = { pdf: "pdf", docx: "docx", text: "txt", html: "html" };

const safeId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
const fileFor = (id: string, kind: OriginalKind) => path.join(DIR, `${id}.${EXT[kind]}`);
const editsFile = (id: string) => path.join(DIR, `${id}.edits.json`);

export function saveOriginal(resumeId: string, kind: Exclude<OriginalKind, "html">, content: Buffer | string) {
  if (!safeId(resumeId)) return;
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(fileFor(resumeId, kind), content);
}

export function findOriginal(resumeId: string): { kind: OriginalKind; file: string } | null {
  if (!safeId(resumeId)) return null;
  for (const kind of ["pdf", "docx", "text", "html"] as OriginalKind[]) {
    const file = fileFor(resumeId, kind);
    if (fs.existsSync(file)) return { kind, file };
  }
  return null;
}

export function deleteOriginal(resumeId: string) {
  const o = findOriginal(resumeId);
  if (o) fs.rmSync(o.file, { force: true });
  if (safeId(resumeId)) fs.rmSync(editsFile(resumeId), { force: true });
}

// ---------------------------------------------------------------------------
// Edits
// ---------------------------------------------------------------------------

const rgb = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1), z.number().min(0).max(1)]);
const num = z.number().finite();

export const pdfEditSchema = z.object({
  key: z.string().max(40),
  page: z.number().int().min(1).max(500),
  x: num, y: num, w: num.min(0), h: num.min(0),
  size: z.number().min(1).max(200),
  font: z.enum(["sans", "serif", "mono"]),
  bold: z.boolean(),
  italic: z.boolean(),
  color: rgb,
  bg: rgb,
  original: z.string().max(2000),
  text: z.string().max(2000),
});
export type PdfEdit = z.infer<typeof pdfEditSchema>;

export const editsSchema = z.object({
  pdf: z.array(pdfEditSchema).max(2000).optional(),
  docx: z.record(z.string().regex(/^\d+$/), z.string().max(5000)).optional(),
  text: z.string().max(200_000).optional(),
});
export type Edits = z.infer<typeof editsSchema>;

export function readEdits(resumeId: string): Edits {
  if (!safeId(resumeId)) return {};
  try {
    const parsed = editsSchema.safeParse(JSON.parse(fs.readFileSync(editsFile(resumeId), "utf8")));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export function writeEdits(resumeId: string, edits: Edits) {
  if (!safeId(resumeId)) return;
  fs.mkdirSync(DIR, { recursive: true });
  const empty = !edits.pdf?.length && !Object.keys(edits.docx ?? {}).length && edits.text === undefined;
  if (empty) fs.rmSync(editsFile(resumeId), { force: true });
  else fs.writeFileSync(editsFile(resumeId), JSON.stringify(edits));
}

export const hasEdits = (e: Edits) => !!(e.pdf?.length || Object.keys(e.docx ?? {}).length || e.text !== undefined);

// ---------------------------------------------------------------------------
// PDF: cover the old line with its background colour and draw the new text in the same place
// ---------------------------------------------------------------------------

export async function applyPdfEdits(original: Buffer, edits: PdfEdit[]): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb: color } = await import("pdf-lib");
  const doc = await PDFDocument.load(original, { ignoreEncryption: true });
  const fonts = new Map<string, Awaited<ReturnType<typeof doc.embedFont>>>();
  const FONT_NAMES = {
    sans: ["Helvetica", "HelveticaBold", "HelveticaOblique", "HelveticaBoldOblique"],
    serif: ["TimesRoman", "TimesRomanBold", "TimesRomanItalic", "TimesRomanBoldItalic"],
    mono: ["Courier", "CourierBold", "CourierOblique", "CourierBoldOblique"],
  } as const;

  const changed = edits.filter((e) => e.text !== e.original && doc.getPages()[e.page - 1]);

  // 1. Remove the old text itself from each page (so it isn't just hidden under a box).
  const { removeTextAt } = await import("./pdfTextRemove");
  const removedCount = new Map<PdfEdit, number>();
  for (const pageNo of new Set(changed.map((e) => e.page))) {
    const onPage = changed.filter((e) => e.page === pageNo);
    let counts: number[] = onPage.map(() => 0);
    try {
      counts = await removeTextAt(doc, doc.getPages()[pageNo - 1], onPage.map((e) => ({ x: e.x, y: e.y, w: e.w, size: e.size })));
    } catch (err) {
      console.error("PDF edit: couldn't remove original text, covering it instead", err);
    }
    onPage.forEach((e, i) => removedCount.set(e, counts[i]));
  }

  // 2. Draw the new text in the same place, size and colour.
  for (const e of changed) {
    const page = doc.getPages()[e.page - 1];
    const name = FONT_NAMES[e.font][(e.bold ? 1 : 0) + (e.italic ? 2 : 0)];
    if (!fonts.has(name)) fonts.set(name, await doc.embedFont(StandardFonts[name]));
    const font = fonts.get(name)!;

    // Standard PDF fonts only cover Latin-1-ish characters; swap or drop anything else.
    const safe = [...e.text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')]
      .map((ch) => {
        try {
          font.widthOfTextAtSize(ch, 10);
          return ch;
        } catch {
          return "?";
        }
      })
      .join("");

    // Keep the same size and let longer text run to the right; only shrink (to 70% at most) if it would
    // run off the page.
    let size = e.size;
    const room = Math.max(e.w, page.getWidth() - e.x - 28, 20);
    const width = font.widthOfTextAtSize(safe, size);
    if (width > room) size = Math.max(e.size * 0.7, (size * room) / width);

    const pad = Math.max(1, e.size * 0.12);
    // Fallback: if the old text couldn't be removed from the file, paint over it with the background colour.
    if (!removedCount.get(e)) page.drawRectangle({
      x: e.x - pad,
      y: e.y - e.size * 0.28,
      width: Math.max(e.w, font.widthOfTextAtSize(safe, size)) + pad * 2,
      height: e.size * 1.22,
      color: color(...e.bg),
    });
    if (safe) page.drawText(safe, { x: e.x, y: e.y, size, font, color: color(...e.color) });
  }
  return doc.save();
}

// ---------------------------------------------------------------------------
// Word: change only the text of edited paragraphs, so styles and layout are untouched
// ---------------------------------------------------------------------------

export type DocxParagraph = {
  index: number;
  text: string;
  style: string;
  align: "left" | "center" | "right" | "both";
  bold: boolean;
  italic: boolean;
  size: number | null; // pt
  color: string | null;
  list: boolean;
  table: boolean;
};

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

async function loadDocx(buf: Buffer) {
  const [{ default: JSZip }, { DOMParser }] = await Promise.all([import("jszip"), import("@xmldom/xmldom")]);
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) throw new Error("Not a Word document");
  const dom = new DOMParser().parseFromString(xml, "text/xml");
  return { zip, dom };
}

type El = Element;
const kids = (el: El, tag: string) => Array.from(el.getElementsByTagNameNS(W, tag)) as El[];
const nearestP = (el: Node): El | null => {
  let n: Node | null = el.parentNode;
  while (n && !(n.nodeType === 1 && (n as El).localName === "p" && (n as El).namespaceURI === W)) n = n.parentNode;
  return n as El | null;
};
/** Text, tab and break nodes that belong to this paragraph (not to a nested text box paragraph). */
function ownTextNodes(p: El): El[] {
  const out: El[] = [];
  const walk = (n: Node) => {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== 1) continue;
      const e = c as El;
      if (e.namespaceURI === W && e.localName === "p") continue; // nested paragraph
      if (e.namespaceURI === W && (e.localName === "t" || e.localName === "tab" || e.localName === "br") && nearestP(e) === p) out.push(e);
      else walk(e);
    }
  };
  walk(p);
  return out;
}
const paragraphText = (p: El) =>
  ownTextNodes(p)
    .map((n) => (n.localName === "t" ? n.textContent ?? "" : n.localName === "tab" ? "\t" : "\n"))
    .join("");

const attr = (el: El | undefined, name = "val") => el?.getAttributeNS(W, name) ?? el?.getAttribute(`w:${name}`) ?? null;

export async function docxParagraphs(buf: Buffer): Promise<DocxParagraph[]> {
  const { dom } = await loadDocx(buf);
  return kids(dom.documentElement, "p").map((p, index) => {
    const pPr = kids(p, "pPr")[0];
    const firstRun = kids(p, "r").find((r) => kids(r, "t").length);
    const rPr = firstRun ? kids(firstRun, "rPr")[0] : undefined;
    const sz = attr(rPr ? kids(rPr, "sz")[0] : undefined);
    const col = attr(rPr ? kids(rPr, "color")[0] : undefined);
    const jc = attr(pPr ? kids(pPr, "jc")[0] : undefined);
    const b = rPr ? kids(rPr, "b")[0] : undefined;
    const i = rPr ? kids(rPr, "i")[0] : undefined;
    let table = false;
    for (let n: Node | null = p.parentNode; n; n = n.parentNode) if ((n as El).localName === "tc") table = true;
    return {
      index,
      text: paragraphText(p),
      style: attr(pPr ? kids(pPr, "pStyle")[0] : undefined) ?? "",
      align: jc === "center" ? "center" : jc === "right" || jc === "end" ? "right" : jc === "both" ? "both" : "left",
      bold: !!b && attr(b) !== "0" && attr(b) !== "false",
      italic: !!i && attr(i) !== "0" && attr(i) !== "false",
      size: sz ? Number(sz) / 2 : null,
      color: col && /^[0-9a-f]{6}$/i.test(col) ? `#${col}` : null,
      list: !!(pPr && kids(pPr, "numPr").length),
      table,
    };
  });
}

export async function applyDocxEdits(buf: Buffer, edits: Record<string, string>): Promise<Buffer> {
  const { zip, dom } = await loadDocx(buf);
  const { XMLSerializer } = await import("@xmldom/xmldom");
  const paragraphs = kids(dom.documentElement, "p");
  for (const [k, text] of Object.entries(edits)) {
    const p = paragraphs[Number(k)];
    if (!p || paragraphText(p) === text) continue;
    const nodes = ownTextNodes(p);
    const first = nodes.find((n) => n.localName === "t") ?? null;
    let run: El | null = first ? (first.parentNode as El) : null;
    if (!run) {
      // Empty paragraph: add a run for the new text.
      run = dom.createElementNS(W, "w:r");
      p.appendChild(run);
    }
    // Remove the old text/tab/break nodes, then write the new text into the first run (tabs and line breaks kept).
    const anchor = first;
    const insertBefore = anchor && anchor.parentNode === run ? anchor : null;
    const parts = text.split(/(\t|\n)/);
    for (const part of parts) {
      if (!part) continue;
      let el: El;
      if (part === "\t") el = dom.createElementNS(W, "w:tab");
      else if (part === "\n") el = dom.createElementNS(W, "w:br");
      else {
        el = dom.createElementNS(W, "w:t");
        el.setAttribute("xml:space", "preserve");
        el.appendChild(dom.createTextNode(part));
      }
      if (insertBefore) run.insertBefore(el, insertBefore);
      else run.appendChild(el);
    }
    for (const n of nodes) n.parentNode?.removeChild(n);
  }
  zip.file("word/document.xml", new XMLSerializer().serializeToString(dom));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

// ---------------------------------------------------------------------------
// The current version of the file (original + edits)
// ---------------------------------------------------------------------------

export async function currentFile(resumeId: string): Promise<{ kind: OriginalKind; bytes: Buffer } | null> {
  const o = findOriginal(resumeId);
  if (!o) return null;
  const bytes = fs.readFileSync(o.file);
  const edits = readEdits(resumeId);
  if (o.kind === "pdf" && edits.pdf?.length) return { kind: "pdf", bytes: Buffer.from(await applyPdfEdits(bytes, edits.pdf)) };
  if (o.kind === "docx" && edits.docx && Object.keys(edits.docx).length) return { kind: "docx", bytes: await applyDocxEdits(bytes, edits.docx) };
  if (o.kind === "text" && edits.text !== undefined) return { kind: "text", bytes: Buffer.from(edits.text, "utf8") };
  return { kind: o.kind, bytes };
}

/** Word → a standalone, script-free HTML page styled like a document. */
export function wordPage(bodyHtml: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html{background:#e2e8f0}
body{max-width:794px;min-height:1123px;margin:24px auto;padding:56px 64px;box-sizing:border-box;background:#fff;
  box-shadow:0 10px 30px rgba(0,0,0,.15);font:14px/1.5 Calibri,Carlito,'Segoe UI',Arial,sans-serif;color:#111}
h1,h2,h3,h4{margin:.8em 0 .3em;line-height:1.2} p{margin:.3em 0} ul,ol{margin:.3em 0 .3em 1.4em;padding:0}
table{border-collapse:collapse;width:100%} td,th{vertical-align:top;padding:2px 6px} img{max-width:100%;height:auto}
a{color:inherit}
</style></head><body>${bodyHtml}</body></html>`;
}
