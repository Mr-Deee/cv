"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "./Logo";

export default function AppHeader({ userName }: { userName: string }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <Logo href="/dashboard" />
        <nav className="flex items-center gap-1">
          <Link href="/dashboard" className="btn-ghost">My CVs</Link>
          <Link href="/templates" className="btn-ghost">Templates</Link>
          <span className="mx-2 hidden text-sm text-slate-500 sm:inline">Hi, {userName.split(" ")[0]}</span>
          <button onClick={logout} className="btn-outline">Log out</button>
        </nav>
      </div>
    </header>
  );
}
