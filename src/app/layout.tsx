import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Akhada Live",
  description: "Your home workout, called live like a cricket match, in your language.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="mx-auto flex min-h-full w-full max-w-[480px] flex-col px-5 py-8">
        {children}
      </body>
    </html>
  );
}
