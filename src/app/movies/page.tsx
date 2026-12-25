import { BrowseCatalogPage, generateBrowseMetadata } from "@/features/browse/BrowseCatalogPage";

export const revalidate = 3600;

export async function generateMetadata() {
  return generateBrowseMetadata("movie");
}

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <BrowseCatalogPage type="movie" searchParams={await searchParams} />;
}
