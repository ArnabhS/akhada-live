import type { Metadata, Viewport } from "next";
import { BottomNav } from "@/components/bottom-nav";
import { LanguageProvider } from "@/components/language-provider";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  // For the picture shown when someone shares the link.
  metadataBase: new URL("https://akhada-live.onrender.com"),
  title: "Akhada Live",
  description: "Your home workout, called live like a cricket match, in your language.",
  twitter: { card: "summary_large_image" },
  appleWebApp: { title: "Akhada Live" },
};

export const viewport: Viewport = { themeColor: "#f6e7d3" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${fontVariables} antialiased`}>
      <body>
        <LanguageProvider>
          <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col sm:border-x sm:border-line">
            <main className="flex flex-1 flex-col overflow-x-clip px-4 pb-4">{children}</main>
            <BottomNav />
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
