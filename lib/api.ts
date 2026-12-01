import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "./auth";
import { normalizeResume } from "./types";
import { TEMPLATE_IDS } from "./templateMeta";

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
export const error = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

export async function authed() {
  const user = await getCurrentUser();
  return user;
}

const MAX_DATA_BYTES = 3 * 1024 * 1024; // room for a resized photo

export const resumePatchSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  template: z.enum(TEMPLATE_IDS as [string, ...string[]]).optional(),
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  data: z.unknown().optional(),
});

type PatchValue = { title?: string; template?: string; accent?: string; data?: ReturnType<typeof normalizeResume> };
export function parseResumePatch(body: unknown): { ok: false; error: string } | { ok: true; value: PatchValue } {
  const parsed = resumePatchSchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: "Invalid CV data" };
  const { data, ...rest } = parsed.data;
  if (data !== undefined) {
    if (JSON.stringify(data).length > MAX_DATA_BYTES) return { ok: false, error: "CV is too large (photo too big?)" };
    return { ok: true, value: { ...rest, data: normalizeResume(data) } };
  }
  return { ok: true, value: rest };
}

// Very small in-memory limiter for login/signup attempts (per key, per window).
const hits = new Map<string, { count: number; reset: number }>();
export function rateLimited(key: string, limit = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return false;
  }
  h.count++;
  return h.count > limit;
}
