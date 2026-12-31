import type { MovieLicenseKind } from "./types";

export function classifyMovieLicense(raw: string): MovieLicenseKind | null {
  const value = raw.toLowerCase();
  if (/creativecommons\.org\/(publicdomain\/zero|licenses\/cc0)/.test(value)) return "cc0";
  if (/creativecommons\.org\/publicdomain\/mark/.test(value)) return "public_domain";
  if (/creativecommons\.org\/licenses\/by-sa\//.test(value)) return "cc_by_sa";
  if (/creativecommons\.org\/licenses\/by-nd\//.test(value)) return "cc_by_nd";
  if (/creativecommons\.org\/licenses\/by\//.test(value)) return "cc_by";
  if (/creativecommons\.org\/licenses\/by-nc|non.?commercial|all rights reserved/.test(value)) return null;
  if (/public domain|public-domain|no known copyright restrictions|us government work/.test(value)) return "public_domain";
  return null;
}
export function isQualifiedMovieFile(file: { name: string; format: string; sizeBytes: number; runtimeSeconds: number | null }): boolean {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const supported = ["mp4", "m4v", "webm", "mkv", "ogv", "mpeg", "mpg"].includes(extension);
  const videoFormat = /mpeg-4|mpeg4|matroska|webm|ogg video|mpeg|video/i.test(file.format);
  return supported && videoFormat && file.sizeBytes >= 10_000_000 && file.sizeBytes <= 1_500_000_000 &&
    file.runtimeSeconds !== null && file.runtimeSeconds >= 20 * 60;
}
