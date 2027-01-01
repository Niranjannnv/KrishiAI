import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { content } from "@/lib/content";
import "./globals.css";

// Loaded by file, because "geist/font/pixel" would load all five pixel fonts
const pixel = localFont({
  src: "../node_modules/geist/dist/fonts/geist-pixel/GeistPixel-Square.woff2",
  variable: "--font-geist-pixel-square",
});

export const metadata: Metadata = {
  title: `${content.brand} · ${content.headline.join(" ")}`,
  description: content.subtext,
};
export const viewport: Viewport = { themeColor: "#0b0909" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${pixel.variable}`} suppressHydrationWarning>
      <head>
        {/* The page is complete without this. It turns on the layout that moves, if the screen is tall enough for it. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `if(matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 500px)").matches)document.documentElement.classList.add("moving","waiting")`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
