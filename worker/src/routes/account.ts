// /api/setup, /api/auth/*, /api/admin/users*, /api/admin/audit

import type { Env } from "../index";
import { ROLES, type Role, audit, createSession, credentials, endSession, requireUser, saltFor, sessionCookie, verifyLogin } from "../auth";
import { HttpError, assertSameOrigin, body, fail, json, str } from "../http";
import { randomHex, safeEqual, sha256 } from "../crypto";

const email = (v: unknown) => {
  const e = str(v, "email", 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new HttpError(400, "Invalid email.");
  return e;
};
const role = (v: unknown): Role => {
  if (!ROLES.includes(v as Role)) throw new HttpError(400, "Invalid role.");
  return v as Role;
};

export async function account(req: Request, env: Env, path: string): Promise<Response | null> {
  const m = req.method;

  // First owner account. Only works while there are no accounts, and needs the
  // one-time setup code (only its SHA-256 is stored).
  if (path === "/api/setup") {
    const count = (await env.DB.prepare("select count(*) as n from users").first<{ n: number }>())!.n;
    if (m === "GET") return json({ needed: count === 0 });
    if (m !== "POST") return null;
    assertSameOrigin(req);
    if (count > 0) return fail(409, "Setup is already done.");
    const b = await body(req);
    const stored = await env.DB.prepare("select value from meta where key = 'setup_code_hash'").first<{ value: string }>();
    if (!stored || !safeEqual(await sha256(str(b.code, "setup code")), stored.value)) return fail(403, "Wrong setup code.");
    const { salt, verifier } = credentials(b.salt, b.verifier);
    const user = { id: randomHex(8), email: email(b.email), name: str(b.name, "name", 80), role: "owner" as Role };
    await env.DB.prepare("insert into users (id, email, name, role, salt, verifier, created_at) values (?, ?, ?, ?, ?, ?, ?)")
      .bind(user.id, user.email, user.name, user.role, salt, await sha256(verifier), Date.now())
      .run();
    await audit(env, user, "setup", user.email);
    return json({ user }, 201, { "Set-Cookie": await createSession(req, env, user.id) });
  }

  if (path === "/api/auth/salt" && m === "POST") {
    assertSameOrigin(req);
    const b = await body(req);
    return json({ salt: await saltFor(env, email(b.email)) });
  }

  if (path === "/api/auth/login" && m === "POST") {
    assertSameOrigin(req);
    const b = await body(req);
    const user = await verifyLogin(req, env, email(b.email), b.proof);
    await audit(env, user, "login");
    return json({ user }, 200, { "Set-Cookie": await createSession(req, env, user.id) });
  }

  if (path === "/api/auth/logout" && m === "POST") {
    assertSameOrigin(req);
    await endSession(req, env);
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie("", 0) });
  }

  if (path === "/api/auth/me" && m === "GET") {
    return json({ user: await requireUser(req, env) });
  }

  // Change own password: must prove the current one.
  if (path === "/api/auth/password" && m === "POST") {
    const user = await requireUser(req, env);
    const b = await body(req);
    await verifyLogin(req, env, user.email, b.currentProof);
    const { salt, verifier } = credentials(b.salt, b.verifier);
    await env.DB.batch([
      env.DB.prepare("update users set salt = ?, verifier = ? where id = ?").bind(salt, await sha256(verifier), user.id),
      env.DB.prepare("delete from sessions where user_id = ?").bind(user.id),
    ]);
    await audit(env, user, "password.change");
    return json({ ok: true }, 200, { "Set-Cookie": await createSession(req, env, user.id) });
  }

  // Accounts: owners only.
  if (path === "/api/admin/users") {
    const me = await requireUser(req, env, "owner");
    if (m === "GET") {
      const { results } = await env.DB.prepare("select id, email, name, role, disabled, created_at, last_login_at from users order by created_at").all();
      return json({ users: results });
    }
    if (m === "POST") {
      // The owner's browser sets a first password (stretched there); the new person changes it after signing in.
      const b = await body(req);
      const { salt, verifier } = credentials(b.salt, b.verifier);
      const user = { id: randomHex(8), email: email(b.email), name: str(b.name, "name", 80), role: role(b.role) };
      const exists = await env.DB.prepare("select 1 from users where email = ?").bind(user.email).first();
      if (exists) return fail(409, "An account with this email already exists.");
      await env.DB.prepare("insert into users (id, email, name, role, salt, verifier, created_at) values (?, ?, ?, ?, ?, ?, ?)")
        .bind(user.id, user.email, user.name, user.role, salt, await sha256(verifier), Date.now())
        .run();
      await audit(env, me, "user.create", user.email, { role: user.role });
      return json({ user }, 201);
    }
    return null;
  }

  const um = path.match(/^\/api\/admin\/users\/([0-9a-f]{16})$/);
  if (um) {
    const me = await requireUser(req, env, "owner");
    const id = um[1];
    const target = await env.DB.prepare("select id, email, role from users where id = ?").bind(id).first<{ id: string; email: string; role: Role }>();
    if (!target) return fail(404, "No such account.");
    const owners = (await env.DB.prepare("select count(*) as n from users where role = 'owner' and disabled = 0").first<{ n: number }>())!.n;
    const lastOwner = target.role === "owner" && owners <= 1;
    if (m === "PATCH") {
      const b = await body(req);
      const next = { role: b.role === undefined ? target.role : role(b.role), disabled: b.disabled === undefined ? undefined : Boolean(b.disabled) };
      if (lastOwner && (next.role !== "owner" || next.disabled)) return fail(409, "Keep at least one owner account.");
      const stmts = [env.DB.prepare("update users set role = ?, disabled = coalesce(?, disabled) where id = ?").bind(next.role, next.disabled === undefined ? null : Number(next.disabled), id)];
      if (b.salt !== undefined) {
        const { salt, verifier } = credentials(b.salt, b.verifier);
        stmts.push(env.DB.prepare("update users set salt = ?, verifier = ? where id = ?").bind(salt, await sha256(verifier), id));
      }
      if (next.disabled || b.salt !== undefined) stmts.push(env.DB.prepare("delete from sessions where user_id = ?").bind(id));
      await env.DB.batch(stmts);
      await audit(env, me, "user.update", target.email, { role: next.role, disabled: next.disabled, passwordReset: b.salt !== undefined });
      return json({ ok: true });
    }
    if (m === "DELETE") {
      if (lastOwner) return fail(409, "Keep at least one owner account.");
      if (id === me.id) return fail(409, "You can't delete your own account.");
      await env.DB.batch([env.DB.prepare("delete from sessions where user_id = ?").bind(id), env.DB.prepare("delete from users where id = ?").bind(id)]);
      await audit(env, me, "user.delete", target.email);
      return json({ ok: true });
    }
    return null;
  }

  if (path === "/api/admin/audit" && m === "GET") {
    await requireUser(req, env, "admin");
    const before = Number(new URL(req.url).searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
    const { results } = await env.DB.prepare("select id, at, user_name, action, target, detail from audit_log where id < ? order by id desc limit 100").bind(before).all();
    return json({ entries: results });
  }

  return null;
}
