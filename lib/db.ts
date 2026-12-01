import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { normalizeResume, type ResumeData, type ResumeRecord } from "./types";

// All data lives in ./data/cvpro.db (created automatically on first run).
const DATA_DIR = process.env.CVPRO_DATA_DIR || path.join(process.cwd(), "data");

declare global {
  // eslint-disable-next-line no-var
  var __cvproDb: Database.Database | undefined;
}

function open(): Database.Database {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new Database(path.join(DATA_DIR, "cvpro.db"));
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS resumes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      template TEXT NOT NULL,
      accent TEXT NOT NULL,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_resumes_user ON resumes(user_id, updated_at DESC);
  `);
  return db;
}

export const db = globalThis.__cvproDb ?? (globalThis.__cvproDb = open());

// ---------- users ----------
export type UserRow = { id: string; name: string; email: string; password_hash: string };

export function findUserByEmail(email: string): UserRow | undefined {
  return db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
}

export function findUserById(id: string): Omit<UserRow, "password_hash"> | undefined {
  return db.prepare("SELECT id, name, email FROM users WHERE id = ?").get(id) as
    | Omit<UserRow, "password_hash">
    | undefined;
}

export function createUser(name: string, email: string, passwordHash: string) {
  const id = randomUUID();
  db.prepare("INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)").run(
    id,
    name,
    email,
    passwordHash
  );
  return { id, name, email };
}

// ---------- resumes ----------
type ResumeRow = {
  id: string;
  title: string;
  template: string;
  accent: string;
  data: string;
  created_at: string;
  updated_at: string;
};

const toRecord = (r: ResumeRow): ResumeRecord => ({
  id: r.id,
  title: r.title,
  template: r.template,
  accent: r.accent,
  data: normalizeResume(JSON.parse(r.data)),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export function listResumes(userId: string): ResumeRecord[] {
  const rows = db
    .prepare("SELECT * FROM resumes WHERE user_id = ? ORDER BY updated_at DESC")
    .all(userId) as ResumeRow[];
  return rows.map(toRecord);
}

/** Always scoped by owner: a user can never read another user's CV. */
export function getResume(userId: string, id: string): ResumeRecord | undefined {
  const row = db.prepare("SELECT * FROM resumes WHERE id = ? AND user_id = ?").get(id, userId) as
    | ResumeRow
    | undefined;
  return row ? toRecord(row) : undefined;
}

export function createResume(
  userId: string,
  input: { title: string; template: string; accent: string; data: ResumeData }
): ResumeRecord {
  const id = randomUUID();
  db.prepare(
    "INSERT INTO resumes (id, user_id, title, template, accent, data) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(id, userId, input.title, input.template, input.accent, JSON.stringify(input.data));
  return getResume(userId, id)!;
}

export function updateResume(
  userId: string,
  id: string,
  patch: Partial<{ title: string; template: string; accent: string; data: ResumeData }>
): ResumeRecord | undefined {
  const current = getResume(userId, id);
  if (!current) return undefined;
  const next = { ...current, ...patch };
  db.prepare(
    `UPDATE resumes SET title = ?, template = ?, accent = ?, data = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(next.title, next.template, next.accent, JSON.stringify(next.data), id, userId);
  return getResume(userId, id);
}

export function deleteResume(userId: string, id: string): boolean {
  return db.prepare("DELETE FROM resumes WHERE id = ? AND user_id = ?").run(id, userId).changes > 0;
}
