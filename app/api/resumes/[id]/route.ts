import { deleteResume, getResume, updateResume } from "@/lib/db";
import { authed, error, json, parseResumePatch } from "@/lib/api";
import { deleteOriginal } from "@/lib/originals";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const user = await authed();
  if (!user) return error("Not signed in", 401);
  const resume = getResume(user.id, (await params).id);
  return resume ? json({ resume }) : error("Not found", 404);
}

export async function PUT(req: Request, { params }: Ctx) {
  const user = await authed();
  if (!user) return error("Not signed in", 401);
  const parsed = parseResumePatch(await req.json().catch(() => null));
  if (!parsed.ok) return error(parsed.error);
  const resume = updateResume(user.id, (await params).id, parsed.value);
  return resume ? json({ resume }) : error("Not found", 404);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await authed();
  if (!user) return error("Not signed in", 401);
  const id = (await params).id;
  if (!deleteResume(user.id, id)) return error("Not found", 404);
  deleteOriginal(id);
  return json({ ok: true });
}
