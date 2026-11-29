import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { RegisterWorker } from "@/components/pwa/RegisterWorker";
import { en } from "@/i18n/en";
import "./globals.css";

// Fredoka for titles and amounts, Nunito for everything else (design V3).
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
  themeColor: "#138A55",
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
        <RegisterWorker />
      </body>
    </html>
  );
}
