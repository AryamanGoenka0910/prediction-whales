import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Suspense } from "react";
import { getViewer, type Viewer } from "@/lib/plan";
import { Nav, NavLinks } from "./nav";
import { LINKS, container } from "./ui";
import "./globals.css";

const plexSans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "Prediction Whales", template: "%s · Prediction Whales" },
  description: "Signals from the positions where Polymarket's best traders agree.",
  openGraph: { siteName: "Prediction Whales", type: "website" },
};

function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2 text-[15px] font-semibold tracking-tight">
      <svg aria-hidden viewBox="0 0 24 24" className="size-6 text-accent">
        <rect width="24" height="24" rx="6" fill="currentColor" opacity=".15" />
        <path
          d="M5 13c2.300 0 2.300-2.500 4.700-2.500s2.300 2.500 4.600 2.500 2.400-2.500 4.700-2.500M5 17.500c2.300 0 2.300-2.500 4.700-2.500s2.300 2.500 4.600 2.500 2.400-2.500 4.700-2.500M12 8V4.500m0 0L10.200 6.300M12 4.500l1.800 1.800"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>
        Prediction <span className="text-accent">Whales</span>
      </span>
    </Link>
  );
}

function AccountLinks({ viewer }: { viewer: Viewer | null }) {
  const pro = viewer?.pro;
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
        href={viewer?.user ? "/account" : "/login?next=/dashboard"}
        className="flex h-8 items-center rounded-md px-2 text-sm font-medium text-dim transition-colors duration-150 hover:text-fg"
      >
        {viewer?.user ? "Account" : "Sign in"}
      </Link>
    </>
  );
}

async function HeaderAccount() {
  return <AccountLinks viewer={await getViewer()} />;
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
              <Suspense fallback={<AccountLinks viewer={null} />}>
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
            <p>© 2026 Prediction Whales</p>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
              {LINKS.flatMap((l) => l.pages).map(([href, text]) => (
                <Link key={href} href={href} className="transition-colors duration-150 hover:text-fg">
                  {text}
                </Link>
              ))}
              <Link href="/methodology" className="transition-colors duration-150 hover:text-fg">
                Methodology
              </Link>
              <Link href="/docs/api" className="transition-colors duration-150 hover:text-fg">
                API docs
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
              Trader data from Polymarket. Signals are information, not financial advice.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
