import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Martian_Mono, Sofia_Sans_Extra_Condensed } from "next/font/google";
import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";
import { ResetButton } from "@/components/ui/ResetButton";
import { Toaster } from "@/components/ui/Toast";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const sofia = Sofia_Sans_Extra_Condensed({ variable: "--font-sofia", subsets: ["latin"], weight: ["600", "700", "800"] });
const atkinson = Atkinson_Hyperlegible({ variable: "--font-atkinson", subsets: ["latin"], weight: ["400", "700"] });
const martian = Martian_Mono({ variable: "--font-martian", subsets: ["latin"], weight: ["400", "600"] });

export const metadata: Metadata = {
  title: { default: "GridWatch AI: switching decisions with the arithmetic attached", template: "%s | GridWatch AI" },
  description: "GridWatch AI checks grid requests against telemetry and procedures, blocks what is unsafe, and sends high-impact switching to two engineers.",
};
export const viewport: Viewport = { themeColor: "#E3E8DC" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sofia.variable} ${atkinson.variable} ${martian.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="btn btn-primary fixed left-3 top-3 z-[60] -translate-y-24 focus:translate-y-0">Skip to content</a>
        <StoreProvider>
          <Navbar />
          <main id="main" className="flex-1 pb-20">{children}</main>
          <footer className="border-t border-seam bg-tile"><div className="wrap flex flex-wrap items-center justify-between gap-4 py-6"><p className="text-sm text-muted">GridWatch AI is a demonstration. Turag Valley Power, its stations, people and tariff are fictional.</p><ResetButton /></div></footer>
          <Toaster />
        </StoreProvider>
      </body>
    </html>
  );
}
