"use client";

import { useState } from "react";
import { api } from "@/components/admin/client";
import { can, lockProof, newCredentials, stretch, useLoad, useUser, Loading, type Role } from "@/components/admin/data";
import { PageHead, SetupNotice, formatDate } from "@/components/admin/Page";
import { Section } from "@/components/admin/fields";
import s from "@/components/admin/admin.module.css";

interface Account {
  id: string;
  email: string;
  name: string;
  role: Role;
  disabled: number;
  created_at: number;
  last_login_at: number | null;
}

const ROLE_TEXT: Record<Role, string> = {
  owner: "Owner — everything, including accounts and the lock password",
  admin: "Admin — edit, publish and delete content; sees the activity log",
  editor: "Editor — edit and publish content (can't delete)",
};

const when = (t: number | null) => (t ? formatDate(new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10)) : "never");

function Msg({ m }: { m?: { ok: boolean; text: string } }) {
  if (!m) return null;
  return <p className={`${s.help} ${m.ok ? s.ok : s.err}`} role="status">{m.text}</p>;
}

/** Change your own password. */
function MyPassword() {
  const user = useUser()!;
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 10) return setMsg({ ok: false, text: "Use at least 10 characters." });
    setBusy(true);
    setMsg(undefined);
    try {
      const salt = await api("POST", "/api/auth/salt", { email: user.email });
      const r = await api("POST", "/api/auth/password", { currentProof: await stretch(current, salt.salt as string), ...(await newCredentials(next)) });
      if (!r.ok) throw new Error(r.message ?? "Could not change the password.");
      setCurrent("");
      setNext("");
      setMsg({ ok: true, text: "Password changed. Other devices were signed out." });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
    setBusy(false);
  }
  return (
    <Section title="Your account" hint={`${user.name} · ${user.email} · ${user.role}`}>
      <form className={s.form} onSubmit={save} style={{ maxWidth: 420 }}>
        <input className={s.input} type="text" autoComplete="username" value={user.email} readOnly hidden />
        <div className={s.field}>
          <label className={s.label} htmlFor="cur">Current password</label>
          <input id="cur" className={s.input} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor="new">New password</label>
          <input id="new" className={s.input} type="password" autoComplete="new-password" minLength={10} value={next} onChange={(e) => setNext(e.target.value)} required />
        </div>
        <Msg m={msg} />
        <button className={`${s.btn} ${s.primary}`} disabled={busy}>{busy ? "Saving…" : "Change password"}</button>
      </form>
    </Section>
  );
}

/** Owners: everyone's accounts. */
function People() {
  const me = useUser()!;
  const r = useLoad(async () => {
    const res = await api("GET", "/api/admin/users");
    if (!res.ok) throw new Error(res.message ?? "Could not load the accounts.");
    return res.users as Account[];
  });
  const [form, setForm] = useState({ name: "", email: "", role: "editor" as Role, password: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (form.password.length < 10) return setMsg({ ok: false, text: "Give them a first password of at least 10 characters." });
    setBusy(true);
    const res = await api("POST", "/api/admin/users", { name: form.name, email: form.email, role: form.role, ...(await newCredentials(form.password)) });
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: res.message ?? "Could not add the account." });
    setMsg({ ok: true, text: `Account added. Send ${form.name} the first password privately; they can change it under Accounts.` });
    setForm({ name: "", email: "", role: "editor", password: "" });
    r.reload();
  }
  async function patch(a: Account, change: Record<string, unknown>, done: string) {
    const res = await api("PATCH", `/api/admin/users/${a.id}`, change);
    setMsg(res.ok ? { ok: true, text: done } : { ok: false, text: res.message ?? "Could not save." });
    r.reload();
  }
  async function resetPassword(a: Account) {
    const pw = window.prompt(`New first password for ${a.name} (at least 10 characters):`);
    if (!pw) return;
    if (pw.length < 10) return setMsg({ ok: false, text: "Use at least 10 characters." });
    await patch(a, await newCredentials(pw), `Password reset for ${a.name}. They were signed out everywhere.`);
  }
  async function remove(a: Account) {
    if (!window.confirm(`Delete ${a.name}'s account? Their past changes stay in the activity log.`)) return;
    const res = await api("DELETE", `/api/admin/users/${a.id}`);
    setMsg(res.ok ? { ok: true, text: "Account deleted." } : { ok: false, text: res.message ?? "Could not delete." });
    r.reload();
  }

  return (
    <Section title="Accounts" hint="Everyone who can sign in to the admin. Each person has their own account and password.">
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {!r.data && !r.error && <Loading />}
      <ul className={s.list}>
        {r.data?.map((a) => (
          <li key={a.id} className={s.row}>
            <div className={s.rowMain}>
              <span className={s.rowTitle}>
                {a.name} {a.id === me.id && <span className={s.pill}>You</span>} {a.disabled ? <span className={`${s.pill} ${s.pillWarn}`}>Disabled</span> : null}
              </span>
              <div className={s.rowMeta}>
                <span>{a.email}</span>
                <span>·</span>
                <span>Last sign-in: {when(a.last_login_at)}</span>
              </div>
            </div>
            <div className={s.rowActions}>
              <select className={s.input} style={{ width: "auto" }} value={a.role} disabled={a.id === me.id} onChange={(e) => patch(a, { role: e.target.value }, `${a.name} is now ${e.target.value}.`)} aria-label={`Role of ${a.name}`}>
                <option value="owner">Owner</option>
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
              </select>
              {a.id !== me.id && (
                <>
                  <button type="button" className={`${s.btn} ${s.small}`} onClick={() => resetPassword(a)}>Reset password</button>
                  <button type="button" className={`${s.btn} ${s.small}`} onClick={() => patch(a, { disabled: !a.disabled }, a.disabled ? `${a.name} can sign in again.` : `${a.name} can no longer sign in.`)}>
                    {a.disabled ? "Enable" : "Disable"}
                  </button>
                  <button type="button" className={`${s.btn} ${s.small} ${s.danger}`} onClick={() => remove(a)}>Delete</button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Msg m={msg} />
      <form className={s.form} onSubmit={add} style={{ marginTop: 24 }}>
        <p className={s.label}>Add a person</p>
        <div className={s.cols}>
          <input className={s.input} placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required aria-label="Name" />
          <input className={s.input} type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required aria-label="Email" />
        </div>
        <div className={s.cols}>
          <select className={s.input} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} aria-label="Role">
            <option value="editor">Editor</option>
            <option value="admin">Admin</option>
            <option value="owner">Owner</option>
          </select>
          <input className={s.input} type="text" placeholder="First password (min. 10)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={10} aria-label="First password" autoComplete="off" />
        </div>
        <p className={s.help}>{ROLE_TEXT[form.role]}</p>
        <button className={`${s.btn} ${s.primary}`} disabled={busy}>{busy ? "Adding…" : "Add account"}</button>
      </form>
    </Section>
  );
}

/** Owners: the password that locks player positions. */
function LockPassword() {
  const st = useLoad(async () => (await api("GET", "/api/admin/locks")) as { passwordSet?: boolean });
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 6) return setMsg({ ok: false, text: "Use at least 6 characters." });
    setBusy(true);
    try {
      const r = await api("POST", "/api/admin/lock-password", { verifier: await lockProof(pw) });
      if (!r.ok) throw new Error(r.message ?? "Could not save.");
      setPw("");
      setMsg({ ok: true, text: "Lock password saved." });
      st.reload();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
    setBusy(false);
  }
  return (
    <Section title="Lock password" hint="Needed to lock or unlock a player's position (Top 7, International, National). Only owners can set it.">
      {st.data && !st.data.passwordSet && <SetupNotice>No lock password is set yet, so positions can&apos;t be locked or unlocked. Set it here (you can use the same one as before).</SetupNotice>}
      <form className={s.form} onSubmit={save} style={{ maxWidth: 420 }}>
        <input className={s.input} type="password" autoComplete="new-password" placeholder={st.data?.passwordSet ? "New lock password" : "Lock password"} value={pw} onChange={(e) => setPw(e.target.value)} aria-label="Lock password" />
        <Msg m={msg} />
        <button className={`${s.btn} ${s.primary}`} disabled={busy || !pw}>{busy ? "Saving…" : st.data?.passwordSet ? "Change lock password" : "Set lock password"}</button>
      </form>
    </Section>
  );
}

export function Accounts() {
  const user = useUser();
  return (
    <>
      <title>Accounts — Admin</title>
      <PageHead kicker="Admin" title="Accounts" lede="Your sign-in, and (for owners) who else can use the admin." />
      <MyPassword />
      {can(user, "owner") && (
        <>
          <People />
          <LockPassword />
        </>
      )}
    </>
  );
}

/** Admins: who changed what, newest first. */
export function Activity() {
  const [before, setBefore] = useState<number | undefined>();
  const r = useLoad(async () => {
    const res = await api("GET", `/api/admin/audit${before ? `?before=${before}` : ""}`);
    if (!res.ok) throw new Error(res.message ?? "Could not load the activity.");
    return res.entries as Array<{ id: number; at: number; user_name: string | null; action: string; target: string | null }>;
  }, [before]);
  const label = (a: string) =>
    ({ login: "Signed in", setup: "Created the first account", "password.change": "Changed their password", "user.create": "Added an account", "user.update": "Changed an account", "user.delete": "Deleted an account", "locks.password": "Set the lock password", "build.request": "Rebuilt the website", "locks.lock": "Locked a position", "locks.unlock": "Unlocked a position", "top-seven.save": "Published the Top 7", "districts.save": "Published the districts", "districts.order": "Arranged district players", "officials.reorder": "Reordered the officials" })[a] ??
    a.replace(/^(\w[\w-]*)\.(save|delete)$/, (_, c: string, v: string) => `${v === "save" ? "Saved" : "Deleted"} ${c.replace(/s$/, "").replace("-", " ")}`);
  return (
    <>
      <title>Activity — Admin</title>
      <PageHead kicker="Admin" title="Activity" lede="Every sign-in and change in the admin: who, what and when (India time)." />
      {r.error && <SetupNotice>{r.error}</SetupNotice>}
      {r.loading && !r.data && <Loading />}
      <ul className={s.list}>
        {r.data?.map((e) => (
          <li key={e.id} className={s.row}>
            <div className={s.rowMain}>
              <span className={s.rowTitle}>
                {label(e.action)}
                {e.target ? ` · ${e.target}` : ""}
              </span>
              <div className={s.rowMeta}>
                <span>{e.user_name ?? "—"}</span>
                <span>·</span>
                <span>{new Date(e.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {r.data && r.data.length === 100 && (
        <button type="button" className={s.btn} onClick={() => setBefore(r.data![r.data!.length - 1].id)}>
          Older
        </button>
      )}
    </>
  );
}

