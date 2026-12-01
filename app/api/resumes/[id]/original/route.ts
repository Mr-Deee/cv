import fs from "node:fs";
import { getResume } from "@/lib/db";
import { authed, error } from "@/lib/api";
import { docxToHtml } from "@/lib/cvImport";
import { currentFile, findOriginal, wordPage } from "@/lib/originals";

export const runtime = "nodejs";

// Shows the uploaded CV (with any in-place edits applied) to its owner. ?pristine=1 shows the untouched upload.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authed();
  if (!user) return error("Not signed in", 401);
  const { id } = await params;
  if (!getResume(user.id, id)) return error("Not found", 404);

  const pristine = new URL(req.url).searchParams.get("pristine") === "1";
  const o = findOriginal(id);
  const file = pristine && o ? { kind: o.kind, bytes: fs.readFileSync(o.file) } : await currentFile(id);
  if (!file) return error("No original file for this CV", 404);

  let body: Uint8Array = new Uint8Array(file.bytes);
  let type = "text/plain; charset=utf-8";
  if (file.kind === "pdf") type = "application/pdf";
  else if (file.kind === "html") type = "text/html; charset=utf-8";
  else if (file.kind === "docx") {
    body = new TextEncoder().encode(wordPage(await docxToHtml(file.bytes)));
    type = "text/html; charset=utf-8";
  }

  return new Response(body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // Converted Word/text documents can't run scripts or load anything external.
      // (Not applied to PDFs: it would stop the browser's built-in PDF viewer.)
      ...(file.kind === "pdf"
        ? {}
        : { "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'; frame-ancestors 'self'" }),
    },
  });
}
