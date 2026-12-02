import fs from "node:fs";
import { getResume, updateResume } from "@/lib/db";
import { authed, error, json } from "@/lib/api";
import { aiEnabled, aiParse, extractText, heuristicParse, type UploadKind } from "@/lib/cvImport";
import { findOriginal } from "@/lib/originals";
import { fixResume } from "@/lib/fixFields";
import type { ResumeData } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

// Re-reads the stored original upload with the current parser and replaces the CV's content.
// Keeps the photo, the style ("My style" design) and sections the user added themselves.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authed();
  if (!user) return error("Not signed in", 401);
  const { id } = await params;
  const resume = getResume(user.id, id);
  if (!resume) return error("Not found", 404);

  const original = findOriginal(id);
  let kind: UploadKind | null = null;
  let buf: Buffer | null = null;
  let text = resume.data.source;
  if (original && original.kind !== "html") {
    kind = original.kind;
    buf = fs.readFileSync(original.file);
    try {
      text = await extractText(kind, buf);
    } catch (e) {
      console.error("Re-read: text extraction failed", e);
    }
  }
  if (!text.trim() && !(aiEnabled() && kind && buf)) return error("There is no uploaded file to re-read for this CV.");

  let data: ResumeData | null = null;
  let method: "ai" | "basic" = "basic";
  if (aiEnabled() && kind && buf) {
    try {
      data = await aiParse(kind, buf, text);
      method = "ai";
    } catch (e) {
      console.error("Re-read: AI parsing failed, using the built-in parser", e);
    }
  }
  data ??= heuristicParse(text);
  data = fixResume(data).data; // safety net for fields the wrong way round

  const keep = resume.data;
  const userSections = keep.custom.filter((c) => !data!.custom.some((n) => n.title.toLowerCase() === c.title.toLowerCase()));
  const next: ResumeData = {
    ...data,
    personal: { ...data.personal, photo: keep.personal.photo },
    custom: [...data.custom, ...userSections],
    source: text,
    design: keep.design,
    designOriginal: keep.designOriginal,
  };
  return json({ resume: updateResume(user.id, id, { data: next }), method });
}
