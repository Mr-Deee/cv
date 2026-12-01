import { createResume, getResume } from "@/lib/db";
import { authed, error, json } from "@/lib/api";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authed();
  if (!user) return error("Not signed in", 401);
  const src = getResume(user.id, (await params).id);
  if (!src) return error("Not found", 404);
  const resume = createResume(user.id, {
    title: `${src.title} (copy)`.slice(0, 120),
    template: src.template,
    accent: src.accent,
    data: src.data,
  });
  return json({ resume }, 201);
}
