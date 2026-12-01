import Link from "next/link";
import Logo from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { GALLERY_TEMPLATES as TEMPLATES } from "@/lib/templateMeta";
import TemplateThumb from "@/components/TemplateThumb";

export default async function Home() {
  const user = await getCurrentUser();
  const featured = ["modern", "professional", "creative", "executive"];

  return (
    <div className="min-h-screen bg-white">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <Link href="/templates" className="btn-ghost">
            Templates
          </Link>
          {user ? (
            <Link href="/dashboard" className="btn-primary">
              My CVs
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">
                Log in
              </Link>
              <Link href="/signup" className="btn-primary">
                Sign up free
              </Link>
            </>
          )}
        </div>
      </nav>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-2">
        <div>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {TEMPLATES.length} professional templates
          </span>
          <h1 className="mt-5 text-5xl font-extrabold leading-tight tracking-tight text-slate-900">
            Build a standout CV in minutes. <span className="text-indigo-600">Edit it forever.</span>
          </h1>
          <p className="mt-5 text-lg text-slate-600">
            Create as many CVs as you need, switch templates and colours with one click, and download a print-ready PDF.
            Everything is saved to your account so you can come back and update it anytime.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={user ? "/dashboard" : "/signup"} className="btn-primary px-6 py-3 text-base">
              {user ? "Go to my CVs" : "Create my CV"}
            </Link>
            <Link href="/templates" className="btn-outline px-6 py-3 text-base">
              Browse templates
            </Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-3 text-sm text-slate-600">
            {["Live preview as you type", "Autosaves to your account", "Change template anytime", "Download as PDF"].map((f) => (
              <li key={f} className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-100 text-xs text-emerald-700">✓</span>
                {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative grid grid-cols-2 gap-4">
          {featured.map((id, i) => (
            <div key={id} className={`overflow-hidden rounded-xl border border-slate-200 shadow-xl ${i % 2 ? "translate-y-8" : ""}`}>
              <TemplateThumb template={id} />
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-500">© {new Date().getFullYear()} CVPro</footer>
    </div>
  );
}
