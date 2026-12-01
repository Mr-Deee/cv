import { notFound } from "next/navigation";
import { ResumeView } from "@/components/cv/templates";
import PrintToolbar from "@/components/PrintToolbar";
import { requireUser } from "@/lib/auth";
import { getResume } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const r = getResume(user.id, (await params).id);
  if (!r) notFound();
  return (
    <div className="min-h-screen bg-slate-200 print:bg-white">
      <PrintToolbar title={r.title} id={r.id} />
      <div className="print-root mx-auto my-8 w-fit shadow-2xl print:my-0">
        <ResumeView template={r.template} data={r.data} accent={r.accent} />
      </div>
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const r = getResume(user.id, (await params).id);
  // The browser uses the page title as the suggested PDF file name.
  return { title: r ? `${r.data.personal.fullName || r.title} - CV` : "CV" };
}
