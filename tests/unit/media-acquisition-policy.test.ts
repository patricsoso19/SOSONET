import { describe, expect, it } from "vitest";
import { assessCatalogMatch, getDownloadEligibility } from "@/lib/media-acquisition/policy";

const rights = { status: "verified_download" as const, permitsDownload: true, permitsHosting: true, permitsRedistribution: true, evidenceUrl: "https://rights.example/license", reviewedAt: "2026-12-28T00:00:00.000Z", validUntil: null };
const verification = { classification: "FULL_MOVIE" as const, integrityStatus: "passed" as const, fileSizeBytes: 1000, durationSeconds: 600, hasVideo: true, checksumSha256: "a".repeat(64) };
const storage = { status: "verified" as const, provider: "r2", objectKey: "media/example.mp4" };

describe("media acquisition policy", () => {
  it("allows only rights-cleared, verified, stored full movies", () => {
    expect(getDownloadEligibility({ rights, verification, storage }).eligible).toBe(true);
  });
  it("blocks trailer files even when rights and storage are valid", () => {
    expect(getDownloadEligibility({ rights, verification: { ...verification, classification: "TRAILER" }, storage })).toMatchObject({ eligible: false, reason: "not_full_length" });
  });
  it("blocks free-to-watch or stream-only rights from direct download", () => {
    expect(getDownloadEligibility({ rights: { ...rights, status: "verified_stream_only", permitsDownload: false }, verification, storage })).toMatchObject({ eligible: false, reason: "rights_not_verified" });
  });
  it("blocks assets without integrity, checksum, or verified storage", () => {
    expect(getDownloadEligibility({ rights, verification: { ...verification, integrityStatus: "not_checked" }, storage }).eligible).toBe(false);
    expect(getDownloadEligibility({ rights, verification, storage: { ...storage, status: "stored" } }).eligible).toBe(false);
  });
  it("blocks expired rights", () => {
    expect(getDownloadEligibility({ rights: { ...rights, validUntil: "2020-01-01T00:00:00.000Z" }, verification, storage })).toMatchObject({ eligible: false, reason: "rights_expired" });
  });
  it("only auto-matches exact identity with a year/runtime check or external ID", () => {
    expect(assessCatalogMatch({ title: "Example Film", releaseYear: 2020, runtimeSeconds: 600 }, { title: "Example Film", releaseYear: 2020, runtimeSeconds: 610 }).automatic).toBe(true);
    expect(assessCatalogMatch({ title: "Example Film", releaseYear: 2020 }, { title: "Example Films", releaseYear: 2020 }).automatic).toBe(false);
    expect(assessCatalogMatch({ title: "Original", releaseYear: 1990, externalId: "tt123" }, { title: "Different local title", releaseYear: 2021, externalId: "tt123" }).automatic).toBe(true);
  });
});