"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowDownUp, ChartColumn, Gem, LayoutDashboard, ListChecks, Radar, Trophy, Users, type LucideIcon } from "lucide-react";
import { LINKS } from "./ui";

const ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard, "/signals": Radar, "/moves": ArrowDownUp, "/analytics": ChartColumn,
  "/leaderboard": Trophy, "/whales": Users, "/track-record": ListChecks, "/pricing": Gem,
};

export function Nav() {
  return <NavLinks path={usePathname()} />;
}

// Rendered with path "" as the fallback while the path is unknown (dynamic routes like /whales/[wallet])
export function NavLinks({ path }: { path: string }) {
  return (
    <nav aria-label="Primary" className="flex min-w-0 gap-1 overflow-x-auto">
      {[...LINKS, { href: "/pricing", label: "Pricing" }].map((l) => {
        const active = path === l.href || path.startsWith(`${l.href}/`);
        const Icon = ICONS[l.href];
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-14 items-center whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors duration-150 ${
              active ? "border-accent text-fg" : "border-transparent text-dim hover:text-fg"
            }`}
          >
            {Icon && <Icon aria-hidden className={`mr-2 size-4 ${active ? "text-accent" : ""}`} />}
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
