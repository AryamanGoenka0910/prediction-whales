import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Suspense } from "react";
import { getViewer } from "@/lib/plan";
import { Nav, NavLinks } from "./nav";
import { LINKS, Pulse, container } from "./ui";
import "./globals.css";

const plexSans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "Prediction Whale", template: "%s · Prediction Whale" },
  description: "Signals from the positions where Polymarket's best traders agree.",
  openGraph: { siteName: "Prediction Whale", type: "website" },
};

function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2 text-[15px] font-semibold tracking-tight">
      {/* A whale's tail, half Yes and half No. Same drawing as icon.svg */}
      <svg aria-hidden viewBox="0 0.700 24 24" className="size-7">
        <path className="fill-yes" d="M12 17.500H7.300C9.700 15.300 10.500 12.900 9.300 10.900C6 11.200 2.700 9.700 1 5.600C5 4.300 9.800 4.200 12 7.300Z" />
        <path className="fill-no" d="M12 17.500H16.700C14.300 15.300 13.500 12.900 14.700 10.900C18 11.200 21.300 9.700 23 5.600C19 4.300 14.200 4.200 12 7.300Z" />
        <path d="M2 20.300c1.700 0 1.700-1.300 3.350-1.300s1.700 1.300 3.350 1.300 1.700-1.300 3.300-1.300 1.700 1.300 3.350 1.300 1.700-1.300 3.350-1.300 1.700 1.300 3.300 1.300" fill="none" className="stroke-bg" strokeWidth="4" />
        <path d="M2 20.300c1.700 0 1.700-1.300 3.350-1.300s1.700 1.300 3.350 1.300 1.700-1.300 3.300-1.300 1.700 1.300 3.350 1.300 1.700-1.300 3.350-1.300 1.700 1.300 3.300 1.300" fill="none" className="stroke-accent" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
      <span>
        Prediction <span className="text-accent">Whale</span>
      </span>
    </Link>
  );
}

async function HeaderAccount() {
  const { user, pro } = await getViewer();
  return (
    <>
      {!pro && (
        <Link
          href="/pricing"
          className="hidden h-8 items-center rounded-md bg-brand px-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand/85 sm:inline-flex"
        >
          Go Pro
        </Link>
      )}
      {pro && <span className="rounded bg-yes/15 px-1.5 py-0.5 text-xs font-semibold text-yes">PRO</span>}
      <Link
        href={user ? "/account" : "/login?next=/dashboard"}
        className="flex h-8 items-center rounded-md px-2 text-sm font-medium text-dim transition-colors duration-150 hover:text-fg"
      >
        {user ? "Account" : "Sign in"}
      </Link>
    </>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // browser extensions (Grammarly etc.) add attributes to these two tags before React loads; children are still checked
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col font-sans" suppressHydrationWarning>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-30 focus:rounded focus:bg-panel focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
          <div className={`${container} flex h-14 items-center gap-4 md:gap-8`}>
            <Logo />
            <Suspense fallback={<NavLinks path="" />}>
              <Nav />
            </Suspense>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {/* never "Sign in" while unsure: signed-in people would see it, and could click it, on every refresh */}
              <Suspense fallback={<Pulse className="h-4 w-16" />}>
                <HeaderAccount />
              </Suspense>
            </div>
          </div>
        </header>

        <main id="main" className="flex flex-1 flex-col">
          {children}
        </main>

        <footer className="mt-16 border-t border-line">
          <div className={`${container} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-6 text-sm text-dim`}>
            <p>© 2026 Prediction Whale</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
              {LINKS.flatMap((l) => l.pages).map(([href, text]) => (
                <Link key={href} href={href} className="transition-colors duration-150 hover:text-fg">
                  {text}
                </Link>
              ))}
              <Link href="/methodology" className="transition-colors duration-150 hover:text-fg">
                Methodology
              </Link>
              <Link href="/disclaimer" className="transition-colors duration-150 hover:text-fg">
                Disclaimer
              </Link>
              <Link href="/terms" className="transition-colors duration-150 hover:text-fg">
                Terms
              </Link>
              <Link href="/privacy" className="transition-colors duration-150 hover:text-fg">
                Privacy
              </Link>
              <Link href="/contact" className="transition-colors duration-150 hover:text-fg">
                Contact
              </Link>
            </nav>
            <p className="w-full text-xs md:w-auto">
              Not affiliated with Polymarket. Uses its public trader data. Signals are information, not financial advice. Polymarket.com does not allow trading from some countries, including the US and UK.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
