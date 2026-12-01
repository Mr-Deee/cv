import { notFound, redirect } from "next/navigation";
import OriginalEditor from "@/components/original/OriginalEditor";
import { requireUser } from "@/lib/auth";
import { getResume } from "@/lib/db";
import { findOriginal } from "@/lib/originals";

export const dynamic = "force-dynamic";

export default async function EditOriginalPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const resume = getResume(user.id, id);
  if (!resume) notFound();
  const original = findOriginal(id);
  // Older uploads only kept a preview, not the file itself.
  if (!original || original.kind === "html") redirect(`/editor/${id}`);
  return <OriginalEditor id={id} title={resume.title} kind={original.kind} />;
}
