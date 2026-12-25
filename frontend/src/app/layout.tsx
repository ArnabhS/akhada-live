import type { Metadata, Viewport } from "next";
import { BottomNav } from "@/components/bottom-nav";
import { LanguageProvider } from "@/components/language-provider";
import { TopBar } from "@/components/top-bar";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Akhada Live",
  description: "Your home workout, called live like a cricket match, in your language.",
  appleWebApp: { title: "Akhada Live" },
};

export const viewport: Viewport = { themeColor: "#fbfbf6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${fontVariables} antialiased`}>
      <body>
        <LanguageProvider>
          <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col sm:border-x sm:border-line">
            <TopBar />
            <main className="flex flex-1 flex-col px-5 pb-6">{children}</main>
            <BottomNav />
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
