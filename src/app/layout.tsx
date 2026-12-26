import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { BillToucan } from "@/components/mascot/BillToucan";
import { RegisterWorker } from "@/components/pwa/RegisterWorker";
import { VisitCounter } from "@/components/usage/VisitCounter";
import { en } from "@/i18n/en";
import { HUES } from "@/lib/theme";
import "./globals.css";

// Fredoka for titles and amounts, Nunito for everything else (NFR-5).
const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  display: "swap",
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: en.app.name,
  description: en.app.tagline,
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: en.app.name, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: HUES.ocean.light },
    { media: "(prefers-color-scheme: dark)", color: HUES.ocean.dark.bg },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fredoka.variable} ${nunito.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        {/* Mobile-first single column; centered on desktop (NFR-1). */}
        <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
          {children}
        </div>
        {/* The root stays mounted between routes, so returning home won't replay it. */}
        <div className="launch" aria-hidden="true">
          <BillToucan pose="party" size={132} />
          <span className="font-display text-4xl font-semibold">
            {en.home.wordmark}
          </span>
        </div>
        <RegisterWorker />
        <VisitCounter />
      </body>
    </html>
  );
}
