import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/providers/AppProviders";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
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
    default: "SOSONET — Discover Movies & TV Shows",
    template: "%s | SOSONET",
  },
  description:
    "Explore trending movies, acclaimed TV series, official trailers, cast filmographies, and where to watch — powered by SOSONET.",
  openGraph: {
    type: "website",
    siteName: "SOSONET",
    title: "SOSONET — Discover Movies & TV Shows",
    description:
      "Explore trending movies, acclaimed TV series, official trailers, cast filmographies, and where to watch.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SOSONET — Discover Movies & TV Shows",
    description:
      "Explore trending movies, acclaimed TV series, official trailers, cast filmographies, and where to watch.",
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
            <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
              {children}
            </main>
            <Footer />
          </div>
        </AppProviders>
      </body>
    </html>
  );
}
