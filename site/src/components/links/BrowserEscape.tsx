"use client";

import { useEffect, useState } from "react";
import s from "@/app/links/links.module.css";

/** Instagram's, Facebook's and similar in-app browsers, where APK downloads often fail. */
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Snapchat|Line\/|Twitter/i;

/**
 * Opened from an Instagram bio: on Android, hand the page to the phone's real
 * browser at once (an intent link; Instagram allows it). iPhones can't be moved
 * out automatically, so they get a one-line hint instead.
 */
export function BrowserEscape() {
  const [hint, setHint] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    if (!IN_APP.test(ua)) return;
    if (/Android/i.test(ua)) {
      try {
        if (sessionStorage.getItem("sl-escaped")) return;
        sessionStorage.setItem("sl-escaped", "1");
      } catch {}
      const url = new URL(location.href);
      // Marks the copy that opens in Chrome, so the same person isn't counted twice.
      url.searchParams.set("via", "instagram");
      const fallback = encodeURIComponent(url.toString());
      location.href = `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;S.browser_fallback_url=${fallback};end`;
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shown once, after the first paint
    if (/iPhone|iPad|iPod/i.test(ua)) setHint(true);
  }, []);
  if (!hint) return null;
  return (
    <p className={s.hint} role="note">
      For the app and the best experience, tap <b>•••</b> then <b>Open in browser</b>
    </p>
  );
}
