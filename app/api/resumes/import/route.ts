import { createResume } from "@/lib/db";
import { authed, error, json } from "@/lib/api";
import { MAX_UPLOAD_BYTES, aiEnabled, aiParse, detectKind, extractText, heuristicParse } from "@/lib/cvImport";
import { saveOriginal } from "@/lib/originals";
import { fixResume } from "@/lib/fixFields";
import { DEFAULT_TEMPLATE, TEMPLATE_IDS, getTemplateMeta } from "@/lib/templateMeta";
import type { ResumeData } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

// multipart/form-data: file (required), template? → creates a new CV from the upload
export async function POST(req: Request) {
  const user = await authed();
  if (!user) return error("Not signed in", 401);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return error("Choose a file to upload");
  if (file.size === 0) return error("That file is empty");
  if (file.size > MAX_UPLOAD_BYTES) return error("File is too large (max 10 MB)");

  const kind = detectKind(file.name, file.type);
  if (!kind) {
    const isOldWord = /\.doc$/i.test(file.name);
    return error(
      isOldWord
        ? "Old .doc files aren't supported — in Word use File › Save As › .docx or PDF, then upload again."
        : "Unsupported file type. Upload a PDF, Word (.docx), RTF or text file."
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  let text = "";
  try {
    text = await extractText(kind, buf);
  } catch (e) {
    console.error("CV import: text extraction failed", e);
    if (!aiEnabled()) return error("Couldn't read that file. Is it a valid, unprotected document?");
  }

  let data: ResumeData | null = null;
  let method: "ai" | "basic" = "basic";
  if (aiEnabled()) {
    try {
      data = await aiParse(kind, buf, text);
      method = "ai";
    } catch (e) {
      console.error("CV import: AI parsing failed, falling back to basic parser", e);
    }
  }
  if (!data) {
    if (text.replace(/\s/g, "").length < 20) {
      return error(
        "No text could be found in this file — it may be a scanned image. Try the original Word file, or a PDF exported from Word/Google Docs."
      );
    }
    data = heuristicParse(text);
  }

  data = fixResume(data).data; // safety net for fields the wrong way round
  data.source = text;

  const requested = form?.get("template");
  const template = typeof requested === "string" && TEMPLATE_IDS.includes(requested) ? requested : DEFAULT_TEMPLATE;
  const baseName = file.name.replace(/\.[^.]+$/, "").slice(0, 100);
  const resume = createResume(user.id, {
    title: data.personal.fullName ? `${data.personal.fullName} — imported` : baseName || "Imported CV",
    template,
    accent: getTemplateMeta(template).defaultAccent,
    data,
  });

  // Keep the original so the editor can show it exactly as uploaded.
  try {
    if (kind === "pdf") saveOriginal(resume.id, "pdf", buf);
    else if (kind === "docx") saveOriginal(resume.id, "docx", buf);
    else saveOriginal(resume.id, "text", text);
  } catch (e) {
    console.error("CV import: couldn't store original file", e);
  }

  return json({ resume, method }, 201);
}
