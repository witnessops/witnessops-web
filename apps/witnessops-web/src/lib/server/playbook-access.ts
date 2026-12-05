import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

export const bookCookie = "wops_playbook_v05";
export const challengeCookie = "wops_playbook_challenge";
export const accessSeconds = 86400;
export const challengeSeconds = 600;

function database(path: string) {
  // mode=rw refuses to recreate a missing pre-provisioned database.
  const db = new DatabaseSync("file:" + path + "?mode=rw", { enableForeignKeyConstraints: true });
  db.exec(`PRAGMA busy_timeout=3000; PRAGMA secure_delete=ON;
    CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, digest TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS grants (id TEXT PRIMARY KEY, expires INTEGER NOT NULL);`);
  const now = Date.now();
  db.prepare("DELETE FROM challenges WHERE expires <= ?").run(now);
  db.prepare("DELETE FROM grants WHERE expires <= ?").run(now);
  return db;
}

function digest(value: string) { return createHash("sha256").update(value).digest("hex"); }

export function makeChallenge(path: string, previous?: string) {
  const id = randomBytes(32).toString("hex");
  const code = String(randomInt(100000000)).padStart(8, "0");
  const db = database(path);
  try {
    const now = Date.now();
    db.prepare("DELETE FROM challenges WHERE id = ?").run(digest(previous ?? ""));
    db.prepare("INSERT INTO challenges VALUES (?, ?, ?, 5)").run(digest(id), digest(id + code), now + challengeSeconds * 1000);
  } finally { db.close(); }
  return { id, code };
}

export function redeemChallenge(path: string, id: string | undefined, code: string) {
  if (!id || !/^[a-f0-9]{64}$/.test(id) || !/^\d{8}$/.test(code)) return null;
  const db = database(path);
  try {
    db.exec("BEGIN IMMEDIATE");
    const key = digest(id);
    const now = Date.now();
    const used = db.prepare("DELETE FROM challenges WHERE id = ? AND digest = ? AND expires > ? AND attempts > 0").run(key, digest(id + code), now);
    if (!used.changes) {
      db.prepare("UPDATE challenges SET attempts = attempts - 1 WHERE id = ? AND attempts > 0").run(key);
      db.exec("COMMIT");
      return null;
    }
    const token = randomBytes(32).toString("hex");
    db.prepare("INSERT INTO grants VALUES (?, ?)").run(digest(token), now + accessSeconds * 1000);
    db.exec("COMMIT");
    return token;
  } finally { db.close(); }
}

export function hasBookAccess(path: string, value?: string) {
  if (!value || !/^[a-f0-9]{64}$/.test(value)) return false;
  const db = database(path);
  try {
    return Boolean(db.prepare("SELECT 1 FROM grants WHERE id = ? AND expires > ?").get(digest(value), Date.now()));
  } finally { db.close(); }
}

export function purgeExpiredPlaybookState(path: string) {
  database(path).close();
}
