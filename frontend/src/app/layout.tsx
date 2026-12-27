import type { Metadata, Viewport } from "next";
import { AppFrame } from "@/components/app-frame";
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
          <AppFrame>{children}</AppFrame>
        </LanguageProvider>
      </body>
    </html>
  );
}
