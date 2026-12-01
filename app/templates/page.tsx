import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import Logo from "@/components/Logo";
import TemplateGallery from "@/components/TemplateGallery";
import ImportCV from "@/components/ImportCV";
import { getCurrentUser } from "@/lib/auth";
import { GALLERY_TEMPLATES as TEMPLATES } from "@/lib/templateMeta";

export default async function TemplatesPage() {
  const user = await getCurrentUser();
  return (
    <div className="min-h-screen">
      {user ? (
        <AppHeader userName={user.name} />
      ) : (
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
            <Logo />
            <div className="flex gap-2">
              <Link href="/login" className="btn-ghost">Log in</Link>
              <Link href="/signup" className="btn-primary">Sign up free</Link>
            </div>
          </div>
        </header>
      )}
      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Choose a template</h1>
            <p className="mt-1 text-slate-500">
              {TEMPLATES.length} designs — you can switch template and colour anytime without losing your content.
            </p>
          </div>
          <div className="text-right">
            <ImportCV loggedIn={!!user} />
            <p className="mt-1 text-xs text-slate-400">Already have a CV? Upload it and edit it here.</p>
          </div>
        </div>
        <TemplateGallery loggedIn={!!user} />
      </main>
    </div>
  );
}
