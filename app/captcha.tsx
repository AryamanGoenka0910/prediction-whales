"use client";

import { useEffect, useRef } from "react";

type Turnstile = { render: (el: HTMLElement, o: { sitekey: string; theme: string; size: string }) => string; remove: (id: string) => void };
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

let loading: Promise<void> | null = null;
const load = () => (loading ??= new Promise<void>((resolve, reject) => {
  const fail = () => { loading = null; reject(new Error("bot check did not load")); };
  document.head.append(Object.assign(document.createElement("script"), {
    src: "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit", onload: () => resolve(), onerror: fail,
  }));
}));

// Cloudflare's bot check. It adds a hidden "cf-turnstile-response" field to the form around it; Supabase verifies it.
// Each answer works once, so a new `attempt` (the form's last result) draws a fresh one.
export function Captcha({ siteKey, attempt }: { siteKey?: string; attempt: unknown }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!siteKey) return;
    let id: string | undefined, gone = false;
    load().then(() => {
      if (!gone && box.current) id = turnstile()?.render(box.current, { sitekey: siteKey, theme: "dark", size: "flexible" });
    }).catch((e) => console.error(e));
    return () => { gone = true; if (id) turnstile()?.remove(id); };
  }, [siteKey, attempt]);
  return siteKey ? <div ref={box} className="min-h-[65px]" /> : null;
}
