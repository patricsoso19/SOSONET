import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/providers/AppProviders";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { SosoNetAIWidget } from "@/components/ai/SosoNetAIWidget";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "SosoNet — Discover Movies & TV Shows",
    template: "%s | SosoNet",
  },
  description:
    "Explore trending 2026+ movies, acclaimed series, K-Dramas, TV shows, and official trailers — powered by SosoNet.",
  openGraph: {
    type: "website",
    siteName: "SosoNet",
    title: "SosoNet — Discover Movies & TV Shows",
    description:
      "Explore trending 2026+ movies, acclaimed series, K-Dramas, TV shows, and official trailers.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SosoNet — Discover Movies & TV Shows",
    description:
      "Explore trending 2026+ movies, acclaimed series, K-Dramas, TV shows, and official trailers.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark ${plusJakarta.variable} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-bg text-text antialiased">
        <AppProviders>
          <div className="flex min-h-screen flex-col">
            <Header />
            <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 2xl:max-w-[1920px] 2xl:px-10">
              {children}
            </main>
            <Footer />
            <SosoNetAIWidget />
          </div>
        </AppProviders>
      </body>
    </html>
  );
}
