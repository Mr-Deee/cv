import fs from "node:fs";
import { getResume } from "@/lib/db";
import { authed, error, json } from "@/lib/api";
import { docxParagraphs, editsSchema, findOriginal, readEdits, writeEdits } from "@/lib/originals";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

async function load(ctx: Ctx) {
  const user = await authed();
  if (!user) return { err: error("Not signed in", 401) };
  const { id } = await ctx.params;
  if (!getResume(user.id, id)) return { err: error("Not found", 404) };
  const o = findOriginal(id);
  if (!o) return { err: error("No original file for this CV", 404) };
  return { id, o };
}

// { kind, edits, paragraphs? (Word), text? (plain text) }
export async function GET(_req: Request, ctx: Ctx) {
  const r = await load(ctx);
  if ("err" in r) return r.err;
  const { id, o } = r;
  const edits = readEdits(id);
  if (o.kind === "docx") return json({ kind: o.kind, edits, paragraphs: await docxParagraphs(fs.readFileSync(o.file)) });
  if (o.kind === "text") return json({ kind: o.kind, edits, text: fs.readFileSync(o.file, "utf8") });
  return json({ kind: o.kind, edits });
}

export async function PUT(req: Request, ctx: Ctx) {
  const r = await load(ctx);
  if ("err" in r) return r.err;
  if (r.o.kind === "html") return error("This older upload can't be edited — upload the file again.", 400);
  const parsed = editsSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return error("Invalid edits");
  writeEdits(r.id, parsed.data);
  return json({ ok: true });
}

// Reset: drop all in-place edits.
export async function DELETE(_req: Request, ctx: Ctx) {
  const r = await load(ctx);
  if ("err" in r) return r.err;
  writeEdits(r.id, {});
  return json({ ok: true });
}
