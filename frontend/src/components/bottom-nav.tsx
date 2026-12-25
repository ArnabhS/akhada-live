"use client";

import { CalendarCheck, ChartNoAxesColumn, Swords, Video } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "./language-provider";

const TABS = [
  { href: "/", key: "today", Icon: CalendarCheck },
  { href: "/match", key: "match", Icon: Video },
  { href: "/scores", key: "scores", Icon: ChartNoAxesColumn },
  { href: "/duel", key: "duel", Icon: Swords },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  return (
    <nav className="sticky bottom-0 z-10 grid grid-cols-4 border-t border-line bg-paper px-2 pb-[env(safe-area-inset-bottom)]">
      {TABS.map(({ href, key, Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-center text-sm leading-none ${
              active ? "font-bold text-orange-deep" : "text-muted"
            }`}
          >
            <Icon aria-hidden size={22} strokeWidth={active ? 2.4 : 1.8} />
            {t(key)}
          </Link>
        );
      })}
    </nav>
  );
}
