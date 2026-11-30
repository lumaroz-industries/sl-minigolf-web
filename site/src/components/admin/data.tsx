"use client";

/**
 * Browser side of the admin: who is signed in, loading data from the API,
 * and password stretching (passwords never leave the browser as typed).
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./client";
import c from "./credits.module.css";

export type Role = "owner" | "admin" | "editor";
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

const RANK: Record<Role, number> = { editor: 1, admin: 2, owner: 3 };
export const can = (user: AdminUser | null | undefined, min: Role) => !!user && RANK[user.role] >= RANK[min];

/** Reads admin data (GET /api/admin/read/<name>). Throws with a readable message. */
export async function read<T>(name: string, params: Record<string, string | undefined> = {}): Promise<T> {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === "string"));
  const r = await api("GET", `/api/admin/read/${name}${q.size ? `?${q}` : ""}`);
  if (!r.ok) throw new Error(r.message ?? "Could not load.");
  return r.data as T;
}

/** Runs a load once (and again on reload()); same shape as the old server-side `attempt`. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    fn().then(
      (data) => live && setState({ data, loading: false }),
      (e: Error) => live && setState({ error: e.message, loading: false }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, ...deps]);
  return { ...state, reload: useCallback(() => setN((x) => x + 1), []) };
}

/** The page's query string (read after the page has loaded in the browser). */
export function useQuery(): URLSearchParams | null {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- only known in the browser
  useEffect(() => setQ(new URLSearchParams(window.location.search)), []);
  return q;
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className={c.loading} role="status" aria-label={label}>
      <span className={c.loadingText}>SL Admin</span>
    </div>
  );
}

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export const randomSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));

/** PBKDF2-SHA256, 600,000 rounds: what is sent instead of the password. */
export async function stretch(password: string, saltHex: string): Promise<string> {
  const salt = new Uint8Array(saltHex.match(/../g)!.map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 }, key, 256));
}

/** A new password as salt + verifier (for setup, new accounts and password changes). */
export async function newCredentials(password: string) {
  const salt = randomSalt();
  return { salt, verifier: await stretch(password, salt) };
}

/** The lock password, stretched with the site's lock salt. */
export async function lockProof(password: string): Promise<string> {
  const r = await api("GET", "/api/admin/locks");
  if (!r.ok || typeof r.salt !== "string") throw new Error(r.message ?? "Could not check the lock password.");
  return stretch(password, r.salt);
}

const Session = createContext<AdminUser | null>(null);
export const useUser = () => useContext(Session);

/** Shows the admin only to signed-in accounts; everyone else goes to the sign-in page. */
export function AdminGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  useEffect(() => {
    api("GET", "/api/auth/me").then((r) => {
      if (r.ok && r.user) setUser(r.user as AdminUser);
      else window.location.replace(`/admin/login${r.message?.includes("sign in") ? "" : "?expired=1"}`);
    });
  }, []);
  if (!user) return <Loading />;
  return <Session.Provider value={user}>{children}</Session.Provider>;
}
