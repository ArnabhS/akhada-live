"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "./language-provider";

const TABS = [
  { href: "/today", key: "today" },
  { href: "/match", key: "match" },
  { href: "/scores", key: "scores" },
  { href: "/duel", key: "duel" },
] as const;

/** These fill the screen and have their own way back. */
const WITHOUT_NAV = ["/match", "/ladder", "/share", "/tournament", "/plan", "/duel/live", "/watch"];

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  if (WITHOUT_NAV.includes(pathname)) return null;
  return (
    <nav className="sticky bottom-0 z-10 grid grid-cols-4 border-t border-sand bg-mitti px-2 pt-1.5 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
      {TABS.map(({ href, key }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={`flex min-h-11 items-center justify-center px-1 text-center text-sm leading-tight font-bold ${
            pathname === href ? "text-green underline decoration-3 underline-offset-8" : "text-muted"
          }`}
        >
          {t(key)}
        </Link>
      ))}
    </nav>
  );
}
