"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** A random id for this browser (no personal data), so visitors can be counted once. */
function visitorId(): string {
  try {
    let v = localStorage.getItem("sl-vid");
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem("sl-vid", v);
    }
    return v;
  } catch {
    return "anon-" + Math.random().toString(36).slice(2, 12);
  }
}

/**
 * Opened inside the public Android app. Any one of these is enough, and the answer
 * is kept for the whole visit (the app shares storage with Chrome, so it can't be
 * kept longer without counting Chrome visits as the app):
 * - ?source=app: the app's start address (app version 6 and later)
 * - ?app-update=site: an old copy of the app, sent on by the old address
 * - launched by the app (referrer android-app://com.slminigolfassociation.app)
 * - the app's full-screen display
 */
function inApp(): boolean {
  try {
    if (sessionStorage.getItem("sl-app")) return true;
    const q = new URLSearchParams(window.location.search);
    const app =
      q.get("source") === "app" ||
      q.get("app-update") === "site" ||
      document.referrer.startsWith("android-app://com.slminigolfassociation.app") ||
      window.matchMedia("(display-mode: standalone)").matches;
    if (app) sessionStorage.setItem("sl-app", "1");
    return app;
  } catch {
    return false;
  }
}

function send(kind: "view" | "ping", path: string) {
  const body = JSON.stringify({ v: visitorId(), p: path, a: inApp(), k: kind });
  try {
    if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) return;
  } catch {}
  void fetch("/api/track", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => undefined);
}

/**
 * Anonymous visit counting for the admin's Analytics page: one "view" per
 * page, and a "still here" ping every 90 seconds while the tab is visible
 * (that's what "live now" counts).
 */
export function Tracker() {
  const path = usePathname();
  useEffect(() => {
    // The bio link page reopened in Chrome after leaving Instagram's browser: already counted there.
    if (new URLSearchParams(window.location.search).get("via") === "instagram") return;
    send("view", path);
  }, [path]);
  useEffect(() => {
    const ping = () => document.visibilityState === "visible" && send("ping", window.location.pathname);
    const t = window.setInterval(ping, 90_000);
    document.addEventListener("visibilitychange", ping);
    return () => (window.clearInterval(t), document.removeEventListener("visibilitychange", ping));
  }, []);
  return null;
}
