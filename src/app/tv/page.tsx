import { BrowseCatalogPage, generateBrowseMetadata } from "@/features/browse/BrowseCatalogPage";

export const revalidate = 3600;

export async function generateMetadata() {
  return generateBrowseMetadata("tv");
}

export default async function TvPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <BrowseCatalogPage type="tv" searchParams={await searchParams} />;
}
