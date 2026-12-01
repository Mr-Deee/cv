import { getResume } from "@/lib/db";
import { authed, error } from "@/lib/api";
import { currentFile } from "@/lib/originals";

export const runtime = "nodejs";

const TYPES = {
  pdf: ["application/pdf", "pdf"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"],
  text: ["text/plain; charset=utf-8", "txt"],
  html: ["text/html; charset=utf-8", "html"],
} as const;

// Downloads the uploaded CV with the in-place edits applied, in its original format.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authed();
  if (!user) return error("Not signed in", 401);
  const { id } = await params;
  const resume = getResume(user.id, id);
  if (!resume) return error("Not found", 404);
  const file = await currentFile(id);
  if (!file) return error("No original file for this CV", 404);

  const [type, ext] = TYPES[file.kind];
  const base = resume.title.replace(/\s+—\s+imported$/, "").replace(/[^\p{L}\p{N} ._-]+/gu, "").trim() || "CV";
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${encodeURIComponent(base)}.${ext}"; filename*=UTF-8''${encodeURIComponent(base)}.${ext}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
