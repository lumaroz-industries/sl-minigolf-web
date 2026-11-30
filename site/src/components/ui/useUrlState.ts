"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Small URL-backed state for filters (?key=value), so filtered views can be
 * shared and survive a refresh. The default value is never written to the URL.
 */
/** Fired after code changes the page's filters in the URL, so every useUrlState re-reads it. */
export const URL_STATE_EVENT = "sl-url-state";

/** Sets URL filters from anywhere on the page (values equal to "" or "all" are removed). */
export function setUrlFilters(values: Record<string, string>) {
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(values)) {
    if (!v || v === "all") url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  }
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event(URL_STATE_EVENT));
}

export function useUrlState<T extends string>(key: string, fallback: T, valid: (v: string) => boolean): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    const read = () => {
      const v = new URLSearchParams(window.location.search).get(key);
      setValue(v !== null && valid(v) ? (v as T) : fallback);
    };
    read();
    // Another part of the page changed the URL (e.g. "See all international players"): follow it.
    window.addEventListener(URL_STATE_EVENT, read);
    return () => window.removeEventListener(URL_STATE_EVENT, read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (v: T) => {
      setValue(v);
      const url = new URL(window.location.href);
      if (v === fallback || v === "") url.searchParams.delete(key);
      else url.searchParams.set(key, v);
      window.history.replaceState(window.history.state, "", url);
    },
    [key, fallback],
  );
  return [value, set];
}
