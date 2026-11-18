"use client";

import { useSearchParams } from "next/navigation";

// A filter kept in the URL query, so a view can be shared or reloaded. The default is left out of the URL.
// Next re-renders useSearchParams readers after history.replaceState, so the URL is the only state.
export function useQueryState(key: string, fallback: string, allowed?: readonly string[]): [string, (v: string) => void] {
  const raw = useSearchParams().get(key);
  const value = raw !== null && (!allowed || allowed.includes(raw)) ? raw : fallback; // ignore hand-edited junk
  const set = (v: string) => {
    const params = new URLSearchParams(window.location.search);
    if (v === fallback) params.delete(key);
    else params.set(key, v);
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  };
  return [value, set];
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}
