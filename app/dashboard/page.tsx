import AppHeader from "@/components/AppHeader";
import Dashboard from "@/components/Dashboard";
import { requireUser } from "@/lib/auth";
import { listResumes } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const resumes = listResumes(user.id);
  return (
    <div className="min-h-screen">
      <AppHeader userName={user.name} />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <Dashboard initial={resumes} />
      </main>
    </div>
  );
}
