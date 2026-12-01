import { createResume, listResumes } from "@/lib/db";
import { authed, error, json, parseResumePatch } from "@/lib/api";
import { emptyResume, sampleResume } from "@/lib/types";
import { DEFAULT_TEMPLATE, getTemplateMeta } from "@/lib/templateMeta";

export async function GET() {
  const user = await authed();
  if (!user) return error("Not signed in", 401);
  return json({ resumes: listResumes(user.id) });
}

// Body: { title?, template?, accent?, withSample?: boolean }
export async function POST(req: Request) {
  const user = await authed();
  if (!user) return error("Not signed in", 401);

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = parseResumePatch({ title: body.title, template: body.template, accent: body.accent });
  if (!parsed.ok) return error(parsed.error);

  const template = parsed.value.template ?? DEFAULT_TEMPLATE;
  const meta = getTemplateMeta(template);
  const data = body.withSample ? structuredClone(sampleResume) : emptyResume();
  if (!body.withSample) {
    data.personal.fullName = user.name;
    data.personal.email = user.email;
  }

  const resume = createResume(user.id, {
    title: parsed.value.title ?? "Untitled CV",
    template,
    accent: parsed.value.accent ?? meta.defaultAccent,
    data,
  });
  return json({ resume }, 201);
}
