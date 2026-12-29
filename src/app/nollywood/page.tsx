import type { Metadata } from "next";
import { BrowseCatalogPage } from "@/features/browse/BrowseCatalogPage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Nollywood Movies",
  description:
    "Explore Nigerian movies across release years in the SosoNet Nollywood catalogue.",
};

export default async function NollywoodPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  return (
    <BrowseCatalogPage
      type="movie"
      searchParams={{
        ...params,
        originCountry: "NG",
        sortBy: params.sortBy ?? "popularity.desc",
      }}
    />
  );
}
