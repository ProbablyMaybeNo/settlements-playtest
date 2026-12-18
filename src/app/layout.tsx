import { Shell } from "@/components/shell/Shell";
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./tokens.css";
import "./globals.css";

const mono = localFont({
  src: "../../public/fonts/JetBrainsMono-VariableFont_wght.ttf",
  weight: "100 800",
  variable: "--jetbrains",
  adjustFontFallback: false,
});
const display = localFont({
  src: "../../public/fonts/vt323-latin-400-normal.woff2",
  weight: "400",
  variable: "--vt323",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: { default: "Settlements Playtest", template: "%s · Settlements Playtest" },
  description: "A miniature skirmish game about ordinary people fighting for what they have built.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${mono.variable} ${display.variable}`}>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
