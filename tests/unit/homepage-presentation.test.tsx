import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
vi.mock("@/components/media/LibraryActionButtons", () => ({ LibraryActionButtons: () => null }));
vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => React.createElement("img", { ...props, alt: props.alt ?? "" }),
}));

import { I18nProvider } from "@/features/i18n/I18nContext";
import { MediaCard } from "@/components/media/MediaCard";
import { MediaCarousel } from "@/components/media/MediaCarousel";
import { TitleActions } from "@/features/details/TitleActions";
import type { MediaSummary } from "@/lib/media-provider/types";

const media: MediaSummary = {
  id: 77,
  mediaType: "movie",
  title: "The Return of Love",
  originalTitle: "The Return of Love",
  overview: "This synopsis must not appear on a homepage card.",
  posterPath: "/poster.jpg",
  backdropPath: "/backdrop.jpg",
  releaseDate: "2026-06-12",
  rating: 9.4,
  voteCount: 1200,
  popularity: 2_500_000,
  originalLanguage: "en",
  originCountry: ["NG"],
  genreIds: [18],
  adult: false,
  badgeLabel: "Nollywood",
  isComingSoon: true,
};

function renderWithI18n(ui: React.ReactNode) {
  return render(<I18nProvider initialLocale="en">{ui}</I18nProvider>);
}

describe("homepage clean presentation", () => {
  it("renders poster, title, and release year in clean Nollywood card mode", () => {
    renderWithI18n(<MediaCard media={media} cleanPresentation />);

    expect(screen.getByRole("img", { name: "The Return of Love" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "The Return of Love" })).toBeInTheDocument();
    expect(screen.getByText("2026")).toBeInTheDocument();
    expect(screen.queryByText("Nigeria")).not.toBeInTheDocument();
    expect(screen.queryByText(/views/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Nollywood/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Coming Soon/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/This synopsis must not appear/)).not.toBeInTheDocument();
    expect(screen.queryByText("9.4")).not.toBeInTheDocument();
  });


  it("uses the separately verified release year when no full release date is available", () => {
    const yearOnly: MediaSummary = { ...media, releaseDate: null, releaseYear: "2026" };
    renderWithI18n(<MediaCard media={yearOnly} cleanPresentation />);
    expect(screen.getByRole("heading", { name: media.title })).toBeInTheDocument();
    expect(screen.getByText("2026")).toBeInTheDocument();
  });

  it("fills the shared portrait card frame with cropped Nollywood artwork", () => {
    const nollywood: MediaSummary = {
      ...media,
      id: -123,
      title: "OKOSISI",
      posterPath: "https://i.ytimg.com/vi/CKkuFOL0LSk/hqdefault.jpg",
      artworkType: "landscape_thumbnail",
      href: "/movie/yt-CKkuFOL0LSk",
    };
    const { unmount } = renderWithI18n(<MediaCard media={nollywood} cleanPresentation />);
    expect(screen.getByRole("img", { name: "OKOSISI" })).toHaveClass("object-cover");
    unmount();

    renderWithI18n(<MediaCard media={media} cleanPresentation />);
    expect(screen.getByRole("img", { name: "The Return of Love" })).toHaveClass("object-cover");
  });

  it("keeps missing release years clean and forces Nollywood portrait treatment in standard cards", () => {
    const missingYear: MediaSummary = { ...media, releaseDate: null };
    const { rerender, container } = renderWithI18n(<MediaCard media={missingYear} />);
    expect(screen.getByRole("heading", { name: media.title })).toBeInTheDocument();
    expect(screen.queryByText("TBA")).not.toBeInTheDocument();

    const landscape: MediaSummary = {
      ...media,
      title: "Landscape Source",
      posterPath: "https://i.ytimg.com/vi/CKkuFOL0LSk/hqdefault.jpg",
      artworkType: "landscape_thumbnail",
      href: "/movie/yt-CKkuFOL0LSk",
    };
    rerender(<I18nProvider initialLocale="en"><MediaCard media={landscape} /></I18nProvider>);
    expect(screen.getByRole("img", { name: "Landscape Source" })).toHaveClass("object-cover");
    expect(container.querySelector("img[aria-hidden='true']")).toBeNull();
    expect(screen.queryByText(/views/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Nollywood")).not.toBeInTheDocument();
    expect(screen.queryByText(/Coming Soon/i)).not.toBeInTheDocument();
  });

  it("hides carousel subtitles while preserving the section heading and cards", () => {
    renderWithI18n(
      <MediaCarousel
        title="Trending Nollywood"
        subtitle="Internal source and promotional context must stay hidden."
        hideSubtitle
        cleanCards
        items={[media]}
      />,
    );

    expect(screen.getByRole("heading", { name: "Trending Nollywood" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "The Return of Love" })).toBeInTheDocument();
    expect(screen.queryByText(/Internal source and promotional context/)).not.toBeInTheDocument();
    expect(screen.queryByText(/views/i)).not.toBeInTheDocument();
  });
});


describe("movie playback and download action safety", () => {
  it("never exposes YouTube watch URLs as SosoNet playback or direct downloads", () => {
    renderWithI18n(
      <TitleActions
        title="Monica"
        mediaType="movie"
        watchNowUrl="https://www.youtube.com/watch?v=AAAAAAAAAAA"
      />,
    );

    expect(screen.queryByRole("link", { name: /Watch Now/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Download/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Watch Now/)).toHaveAttribute("aria-disabled", "true");
  });

  it("enables downloads only for a verified SosoNet media asset ID", () => {
    renderWithI18n(
      <TitleActions
        title="Licensed Movie"
        mediaType="movie"
        watchNowUrl="https://stream.example.com/movie/123"
        mediaAssetId="123e4567-e89b-42d3-a456-426614174000"
      />,
    );

    expect(screen.getByRole("link", { name: /Watch Now/i })).toHaveAttribute(
      "href",
      "#sosonet-full-movie-player",
    );
    expect(screen.getByLabelText("Watch full movie Licensed Movie")).toHaveAttribute("src", "/api/media/123e4567-e89b-42d3-a456-426614174000/stream");
    expect(screen.getByRole("link", { name: /Download/i })).toHaveAttribute(
      "href",
      "/api/media/123e4567-e89b-42d3-a456-426614174000/download",
    );
  });
});
