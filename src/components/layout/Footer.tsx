"use client";

import Image from "next/image";
import Link from "next/link";
import { useI18n } from "@/features/i18n/I18nContext";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="mt-12 border-t border-border bg-surface/60 safe-pb-nav md:mt-16">
      <div className="mx-auto max-w-[1600px] px-4 py-10 sm:px-6 lg:px-8 2xl:max-w-[2048px] 2xl:px-10">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <Image
                src="/images/sosonet-logo-sm.png"
                alt="SosoNet"
                width={36}
                height={36}
                unoptimized
                className="h-9 w-9 shrink-0 object-contain"
              />
              <span className="font-display text-base font-bold tracking-tight text-text">
                Soso<span className="text-accent">Net</span>
              </span>
            </Link>
            <p className="text-xs leading-relaxed text-text-muted">{t.footerTagline}</p>
            <div className="pt-1">
              <LanguageSwitcher />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3 sm:gap-10">
            <div className="space-y-2.5">
              <h3 className="font-semibold text-text">{t.footerExplore}</h3>
              <ul className="space-y-2 text-xs text-text-muted">
                <li><Link href="/" className="hover:text-text">{t.navDiscover}</Link></li>
                <li><Link href="/reels" className="hover:text-accent">{t.reelsTitle}</Link></li>
                <li><Link href="/movies" className="hover:text-text">{t.navMovies}</Link></li>
                <li><Link href="/tv" className="hover:text-text">{t.navTv}</Link></li>
                <li><Link href="/tv?originCountry=KR" className="hover:text-text">{t.kDramaBadge}</Link></li>
                <li><Link href="/search" className="hover:text-text">{t.footerSearch}</Link></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-semibold text-text">{t.footerPersonal}</h3>
              <ul className="space-y-2 text-xs text-text-muted">
                <li><Link href="/account" className="hover:text-text">{t.footerMyAccount}</Link></li>
                <li><Link href="/library" className="hover:text-text">{t.footerWatchlist}</Link></li>
                <li><Link href="/library?tab=favorites" className="hover:text-text">{t.footerFavorites}</Link></li>
                <li><Link href="/library?tab=history" className="hover:text-text">{t.footerViewingHistory}</Link></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-semibold text-text">{t.footerPlatform}</h3>
              <ul className="space-y-2 text-xs text-text-muted">
                <li><Link href="/about" className="hover:text-text">{t.footerAbout}</Link></li>
                <li>
                  <a
                    href="https://www.themoviedb.org/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-text"
                  >
                    TMDB API
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border pt-6 text-xs text-text-muted sm:flex-row sm:items-center md:pe-16">
          <p>{t.footerTmdbNote}</p>
          <p>© {new Date().getFullYear()} SosoNet</p>
        </div>
      </div>
    </footer>
  );
}
