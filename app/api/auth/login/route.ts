import bcrypt from "bcryptjs";
import { z } from "zod";
import { findUserByEmail } from "@/lib/db";
import { startSession } from "@/lib/auth";
import { error, json, rateLimited } from "@/lib/api";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return error("Enter your email and password");
  const { email, password } = parsed.data;

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(`login:${ip}:${email}`, 10)) return error("Too many attempts, try again in 15 minutes", 429);

  const user = findUserByEmail(email);
  const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!user || !ok) return error("Incorrect email or password", 401);

  await startSession(user.id);
  return json({ user: { id: user.id, name: user.name, email: user.email } });
}
