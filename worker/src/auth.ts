// Accounts, sessions and roles.
//
// Login: the browser asks for the account's salt, stretches the password with
// PBKDF2-SHA256 (600,000 rounds) and sends the result ("proof"). The server
// stores only SHA-256(proof), so neither the password nor anything that logs
// in directly is ever stored.

import type { Env } from "./index";
import { HttpError, assertSameOrigin, clientIp, cookie } from "./http";
import { isHex, randomHex, safeEqual, sha256 } from "./crypto";

export type Role = "owner" | "admin" | "editor";
export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

const COOKIE = "sl_session";
const SESSION_DAYS = 30;
const RANK: Record<Role, number> = { editor: 1, admin: 2, owner: 3 };
export const ROLES = Object.keys(RANK) as Role[];

export const sessionCookie = (token: string, maxAge: number) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;

/** Returns the signed-in user, or throws 401 / 403 when the role is too low. */
export async function requireUser(req: Request, env: Env, min: Role = "editor"): Promise<User> {
  assertSameOrigin(req);
  const token = cookie(req, COOKIE);
  if (!token || !isHex(token, 64)) throw new HttpError(401, "Please sign in.");
  const row = await env.DB.prepare(
    `select u.id, u.email, u.name, u.role from sessions s join users u on u.id = s.user_id
     where s.token_hash = ? and s.expires_at > ? and u.disabled = 0`,
  )
    .bind(await sha256(token), Date.now())
    .first<User>();
  if (!row) throw new HttpError(401, "Please sign in.");
  if (RANK[row.role] < RANK[min]) throw new HttpError(403, "Your account can't do this.");
  return row;
}

export async function createSession(req: Request, env: Env, userId: string): Promise<string> {
  const token = randomHex(32);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("insert into sessions (token_hash, user_id, created_at, expires_at, ip, user_agent) values (?, ?, ?, ?, ?, ?)").bind(
      await sha256(token),
      userId,
      now,
      now + SESSION_DAYS * 86400_000,
      clientIp(req),
      (req.headers.get("user-agent") ?? "").slice(0, 200),
    ),
    env.DB.prepare("update users set last_login_at = ? where id = ?").bind(now, userId),
    env.DB.prepare("delete from sessions where expires_at < ?").bind(now),
  ]);
  return sessionCookie(token, SESSION_DAYS * 86400);
}

export async function endSession(req: Request, env: Env) {
  const token = cookie(req, COOKIE);
  if (token && isHex(token, 64)) await env.DB.prepare("delete from sessions where token_hash = ?").bind(await sha256(token)).run();
}

/** The salt for an email. Unknown emails get a stable fake salt, so the answer doesn't reveal who has an account. */
export async function saltFor(env: Env, email: string): Promise<string> {
  const row = await env.DB.prepare("select salt from users where email = ?").bind(email).first<{ salt: string }>();
  if (row) return row.salt;
  const pepper = await env.DB.prepare("select value from meta where key = 'setup_code_hash'").first<{ value: string }>();
  return (await sha256(`fake-salt:${email.toLowerCase()}:${pepper?.value ?? ""}`)).slice(0, 32);
}

const WINDOW = 15 * 60_000;
const MAX_FAILS = 8;

async function throttled(env: Env, key: string): Promise<boolean> {
  const row = await env.DB.prepare("select count, window_start from login_attempts where key = ?").bind(key).first<{ count: number; window_start: number }>();
  return !!row && Date.now() - row.window_start < WINDOW && row.count >= MAX_FAILS;
}

async function recordFailure(env: Env, key: string) {
  const now = Date.now();
  await env.DB.prepare(
    `insert into login_attempts (key, count, window_start) values (?1, 1, ?2)
     on conflict(key) do update set
       count = case when ?2 - window_start > ?3 then 1 else count + 1 end,
       window_start = case when ?2 - window_start > ?3 then ?2 else window_start end`,
  )
    .bind(key, now, WINDOW)
    .run();
}

/** Checks email + proof. Throws on failure; returns the user on success. */
export async function verifyLogin(req: Request, env: Env, email: string, proof: unknown): Promise<User> {
  if (!isHex(proof, 64)) throw new HttpError(400, "Invalid sign-in request.");
  const keys = [`ip:${clientIp(req)}`, `email:${email.toLowerCase()}`];
  for (const k of keys) if (await throttled(env, k)) throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");
  const row = await env.DB.prepare("select id, email, name, role, verifier, disabled from users where email = ?")
    .bind(email)
    .first<User & { verifier: string; disabled: number }>();
  const ok = row && !row.disabled && safeEqual(await sha256(proof), row.verifier);
  if (!ok) {
    for (const k of keys) await recordFailure(env, k);
    throw new HttpError(401, "Wrong email or password.");
  }
  await env.DB.prepare("delete from login_attempts where key in (?, ?)").bind(...keys).run();
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

/** Validates a new salt + verifier pair sent by the browser. */
export function credentials(salt: unknown, verifier: unknown) {
  if (!isHex(salt, 32) || !isHex(verifier, 64)) throw new HttpError(400, "Invalid password data.");
  return { salt, verifier };
}

export async function audit(env: Env, user: Pick<User, "id" | "name"> | null, action: string, target?: string, detail?: unknown) {
  await env.DB.prepare("insert into audit_log (at, user_id, user_name, action, target, detail) values (?, ?, ?, ?, ?, ?)")
    .bind(Date.now(), user?.id ?? null, user?.name ?? null, action, target ?? null, detail === undefined ? null : JSON.stringify(detail).slice(0, 2000))
    .run();
}
