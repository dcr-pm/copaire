import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

// Fonts are downloaded at build time and served from our own site, so no visitor data goes to Google.
const heading = Fredoka({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-heading", display: "swap" });
const body = Nunito({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "Copaire",
  applicationName: "Copaire",
  description: "Share the care of your children, and keep a plain record of what you do.",
  // iPhone and iPad: open from the home screen without Safari's bars.
  appleWebApp: { capable: true, title: "Copaire", statusBarStyle: "default" },
  // Older iPhones only open full screen with this exact tag.
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the bottom bar sit above the iPhone home indicator (see env(safe-area-inset-bottom)).
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6fb" },
    { media: "(prefers-color-scheme: dark)", color: "#141725" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${heading.variable} ${body.variable}`}>
      <body className="min-h-full flex flex-col">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
