"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./client";
import { newCredentials, stretch } from "./data";
import s from "./admin.module.css";

/**
 * Sign in with email and password. The very first time (no accounts yet),
 * it creates the owner account instead, using the one-time setup code.
 */
export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"loading" | "login" | "setup">("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("expired")) setError("Your session ended — please sign in again.");
    api("GET", "/api/auth/me").then((me) => {
      if (me.ok) return router.replace("/admin");
      api("GET", "/api/setup").then((r) => setMode(r.needed ? "setup" : "login"));
    });
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "setup") {
        if (password.length < 10) throw new Error("Use a password of at least 10 characters.");
        const r = await api("POST", "/api/setup", { code: code.trim(), email, name, ...(await newCredentials(password)) });
        if (!r.ok) throw new Error(r.message ?? "Could not create the account.");
      } else {
        const salt = await api("POST", "/api/auth/salt", { email });
        if (!salt.ok) throw new Error(salt.message ?? "Could not sign in.");
        const r = await api("POST", "/api/auth/login", { email, proof: await stretch(password, salt.salt as string) });
        if (!r.ok) throw new Error(r.message ?? "Could not sign in.");
      }
      router.replace("/admin");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (mode === "loading") return <p className={s.help}>Loading…</p>;
  return (
    <form className={s.form} onSubmit={submit}>
      {mode === "setup" && (
        <>
          <p className={s.help}>First time: create the owner account. You need the one-time setup code.</p>
          <div className={s.field}>
            <label className={s.label} htmlFor="code">Setup code</label>
            <input id="code" className={s.input} value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="off" />
          </div>
          <div className={s.field}>
            <label className={s.label} htmlFor="name">Your name</label>
            <input id="name" className={s.input} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          </div>
        </>
      )}
      <div className={s.field}>
        <label className={s.label} htmlFor="email">Email</label>
        <input id="email" className={s.input} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="pw">{mode === "setup" ? "Choose a password" : "Password"}</label>
        <input id="pw" className={s.input} type="password" autoComplete={mode === "setup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === "setup" ? 10 : undefined} />
      </div>
      {error && <p className={`${s.help} ${s.err}`} role="alert">{error}</p>}
      <button className={`${s.btn} ${s.primary}`} disabled={busy || !password || !email}>
        {busy ? (mode === "setup" ? "Creating…" : "Signing in…") : mode === "setup" ? "Create owner account" : "Sign in"}
      </button>
    </form>
  );
}
