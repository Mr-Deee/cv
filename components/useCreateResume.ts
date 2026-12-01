"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function useCreateResume() {
  const router = useRouter();
  const [creating, setCreating] = useState<string | null>(null);

  async function create(template: string, withSample = false) {
    setCreating(template);
    const res = await fetch("/api/resumes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ template, withSample, title: withSample ? "Sample CV" : "My CV" }),
    });
    if (res.status === 401) {
      router.push(`/signup?next=/templates`);
      return;
    }
    const body = await res.json();
    if (body.resume) router.push(`/editor/${body.resume.id}`);
    else setCreating(null);
  }
  return { create, creating };
}
