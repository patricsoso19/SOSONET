import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/providers/AppProviders";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { SosoNetAIWidget } from "@/components/ai/SosoNetAIWidget";
import { getServerI18n } from "@/lib/i18n/server";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6fa" },
    { media: "(prefers-color-scheme: dark)", color: "#080b11" },
  ],
};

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

// Pre-paint script avoids flashing the wrong theme or text direction on reload.
const NO_FLASH_SCRIPT = `(() => {
  try {
    const theme = localStorage.getItem("sosonet.theme");
    if (theme === "light") {
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
    }
    const locale = localStorage.getItem("sosonet.locale");
    if (locale && ["en","sw","fr","es","pt","de","ar"].includes(locale)) {
      document.documentElement.lang = locale;
      document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    }
  } catch {}
})();`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { locale, dir } = await getServerI18n();

  return (
    <html
      lang={locale}
      dir={dir}
      className={`dark ${plusJakarta.variable} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: NO_FLASH_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-bg text-text antialiased overflow-x-hidden">
        <AppProviders initialLocale={locale}>
          <div className="flex min-h-dvh flex-col">
            <Header />
            <main className="mx-auto w-full max-w-[1600px] flex-1 px-3.5 py-4 sm:px-6 sm:py-6 lg:px-8 2xl:max-w-[2048px] 2xl:px-10 safe-pb-nav">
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
