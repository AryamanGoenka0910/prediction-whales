import { LEGAL } from "@/app/legal";

// Pages a signed-in person can open before agreeing: the question itself, and what they are agreeing to
const OPEN = ["/welcome", "/auth", "/terms", "/privacy", "/disclaimer", "/contact"];

export const mustAgree = (path: string, appMetadata: Record<string, unknown> | undefined) =>
  appMetadata?.terms !== LEGAL.LAST_UPDATED && !OPEN.some((p) => path === p || path.startsWith(`${p}/`));
