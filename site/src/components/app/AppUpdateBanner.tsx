"use client";

import { useEffect, useState } from "react";
import { ADMIN_DOWNLOAD_PATH, APP_DOWNLOAD_PATH } from "@/config/app";
import s from "./AppUpdateBanner.module.css";

const KEY = "sl-app-update";

/**
 * Shown only inside an old copy of the Android app (one still opening the
 * old address): the old address sends it here with ?app-update=site|admin.
 * Installing the new version over the old one keeps everything; no need to
 * uninstall first.
 */
export function AppUpdateBanner() {
  const [kind, setKind] = useState<"site" | "admin" | null>(null);
  useEffect(() => {
    let k: string | null = null;
    try {
      const url = new URL(location.href);
      k = url.searchParams.get("app-update");
      if (k) {
        sessionStorage.setItem(KEY, k);
        url.searchParams.delete("app-update");
        history.replaceState(history.state, "", url.pathname + url.search + url.hash);
      } else k = sessionStorage.getItem(KEY);
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after mount
    if (k === "site" || k === "admin") setKind(k);
  }, []);
  if (!kind) return null;
  const close = () => {
    try {
      sessionStorage.setItem(KEY, "done");
    } catch {}
    setKind(null);
  };
  return (
    <div className={s.bar} role="status">
      <div className={s.text}>
        <b>New version of the {kind === "admin" ? "SL Admin" : "SL Mini Golf"} app</b>
        <span>Install it over this one — nothing to uninstall, nothing lost.</span>
      </div>
      <a className={s.go} href={kind === "admin" ? ADMIN_DOWNLOAD_PATH : APP_DOWNLOAD_PATH}>
        Update
      </a>
      <button type="button" className={s.x} onClick={close} aria-label="Not now">
        ×
      </button>
    </div>
  );
}
