"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const KEY = "sl-in-app";

/** True inside the Android app (a Trusted Web Activity of this site). */
function inApp(): boolean {
  try {
    if (sessionStorage.getItem(KEY)) return true;
    const yes = document.referrer.startsWith("android-app://com.slminigolfassociation.");
    if (yes) sessionStorage.setItem(KEY, "1");
    return yes;
  } catch {
    return false;
  }
}

/**
 * In the Android app only: leaving the homepage replaces it in the history
 * instead of adding a step. So the phone's Back button, from any page, never
 * returns to the homepage (and its intro) — it goes back through the pages
 * you opened, then out of the app to the phone's home screen.
 * In a normal browser nothing changes.
 */
export function InAppBack() {
  const router = useRouter();
  useEffect(() => {
    if (!inApp()) return;
    const onClick = (e: MouseEvent) => {
      if (location.pathname !== "/" || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === "/" || url.pathname.startsWith("/download") || url.pathname.startsWith("/api/")) return;
      e.preventDefault();
      router.replace(url.pathname + url.search + url.hash);
    };
    // Capture: runs before the link's own handler, which then sees the click handled.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);
  return null;
}
