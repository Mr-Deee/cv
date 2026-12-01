import bcrypt from "bcryptjs";
import { z } from "zod";
import { createUser, findUserByEmail } from "@/lib/db";
import { startSession } from "@/lib/auth";
import { error, json, rateLimited } from "@/lib/api";

const schema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(`signup:${ip}`, 20)) return error("Too many attempts, try again later", 429);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Invalid details");
  const { name, email, password } = parsed.data;

  if (findUserByEmail(email)) return error("An account with this email already exists", 409);

  const user = createUser(name, email, await bcrypt.hash(password, 10));
  await startSession(user.id);
  return json({ user }, 201);
}
