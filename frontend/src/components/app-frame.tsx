"use client";

import { usePathname } from "next/navigation";
import { BottomNav } from "./bottom-nav";

/** The app is a single phone-wide column. The first page is a poster that fills the screen. */
export function AppFrame({ children }: { children: React.ReactNode }) {
  if (usePathname() === "/") return children;
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col sm:border-x sm:border-line">
      <main className="flex flex-1 flex-col overflow-x-clip px-4 pb-4">{children}</main>
      <BottomNav />
    </div>
  );
}
