import { describe, expect, it } from "vitest";
import { classifyMovieLicense, isQualifiedMovieFile } from "@/lib/movie-library/qualification";

describe("movie acquisition qualification", () => {
  it("accepts public-domain and redistribution-compatible Creative Commons licenses", () => {
    expect(classifyMovieLicense("https://creativecommons.org/licenses/by/4.0/")).toBe("cc_by");
    expect(classifyMovieLicense("https://creativecommons.org/licenses/by-sa/4.0/")).toBe("cc_by_sa");
    expect(classifyMovieLicense("https://creativecommons.org/publicdomain/zero/1.0/")).toBe("cc0");
    expect(classifyMovieLicense("Public Domain")).toBe("public_domain");
  });
  it("rejects non-commercial and unverified rights statements", () => {
    expect(classifyMovieLicense("https://creativecommons.org/licenses/by-nc/4.0/")).toBeNull();
    expect(classifyMovieLicense("All rights reserved")).toBeNull();
    expect(classifyMovieLicense("")).toBeNull();
  });
  it("requires a video format, sufficient file size and full-movie runtime", () => {
    expect(isQualifiedMovieFile({ name: "feature.mp4", format: "MPEG4", sizeBytes: 90_000_000, runtimeSeconds: 5400 })).toBe(true);
    expect(isQualifiedMovieFile({ name: "trailer.mp4", format: "MPEG4", sizeBytes: 90_000_000, runtimeSeconds: 120 })).toBe(false);
    expect(isQualifiedMovieFile({ name: "poster.jpg", format: "JPEG", sizeBytes: 90_000_000, runtimeSeconds: 5400 })).toBe(false);
  });
});
