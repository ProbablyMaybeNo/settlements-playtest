import { Shell } from "@/components/shell/Shell";
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./tokens.css";
import "./globals.css";
import "./entry.css";
import "./touch-targets.css";

const mono = localFont({
  src: "../../public/fonts/JetBrainsMono-VariableFont_wght.ttf",
  weight: "100 800",
  variable: "--jetbrains",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: { default: "Settlements Playtest", template: "%s · Settlements Playtest" },
  description: "A miniature skirmish game about ordinary people fighting for what they have built.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={mono.variable} data-crt="on" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try {
              if (localStorage.getItem("settlements.crt.v1") === "off") document.documentElement.dataset.crt = "off";
            } catch {}`,
          }}
        />
      </head>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
