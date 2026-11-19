"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LINKS } from "./ui";

// Lucide-style outline icons, one per section
const ICONS: Record<string, string> = {
  "/signals": "M3 17l5-5 4 4 8-9M15 7h5v5",
  "/moves": "M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3",
  "/analytics": "M4 20V10M10 20V4M16 20v-7M22 20H2",
  "/leaderboard": "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4",
  "/whales": "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM20 19v-1.5a3.5 3.5 0 0 0-2.5-3.4M15 4.6a3 3 0 0 1 0 5.8",
  "/track-record": "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9",
};

export function Nav() {
  return <NavLinks path={usePathname()} />;
}

// Rendered with path "" as the fallback while the path is unknown (dynamic routes like /whales/[wallet])
export function NavLinks({ path }: { path: string }) {
  return (
    <nav aria-label="Primary" className="flex min-w-0 gap-1 overflow-x-auto">
      {LINKS.map((l) => {
        const active = path === l.href || path.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-14 items-center whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors duration-150 ${
              active ? "border-accent text-fg" : "border-transparent text-dim hover:text-fg"
            }`}
          >
            <svg aria-hidden viewBox="0 0 24 24" className={`mr-2 size-4 ${active ? "text-accent" : ""}`}>
              <path d={ICONS[l.href]} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
