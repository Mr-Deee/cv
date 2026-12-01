import { notFound } from "next/navigation";
import Editor from "@/components/editor/Editor";
import { requireUser } from "@/lib/auth";
import { getResume } from "@/lib/db";
import { findOriginal } from "@/lib/originals";

export const dynamic = "force-dynamic";

export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const resume = getResume(user.id, (await params).id);
  if (!resume) notFound();
  return <Editor initial={resume} original={findOriginal(resume.id)?.kind ?? null} />;
}
