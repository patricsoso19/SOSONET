import "server-only";
import { getAiProviderConfig } from "@/lib/ai/config";
import { detectMessageLanguage } from "@/lib/ai/language";
import { getMediaProvider, type MediaSummary } from "@/lib/media-provider";
import { mapGenreIdsToSlugs, type ReelGenreTag } from "../types";
import type {
  AiIdentificationResult,
  AiProviderStatus,
  ConfidenceLevel,
  DiscoveryCandidate,
  MovieMatchCandidate,
  VerificationStatus,
} from "./types";

interface LlmGuess {
  guessedTitle: string | null;
  guessedYear: number | null;
  mediaType: "movie" | "tv" | "unknown";
  confidence: number;
  detectedLanguage: string | null;
  suggestedCaption: string | null;
  suggestedGenres: ReelGenreTag[];
  reasoning: string;
}

const VALID_GENRES = new Set<ReelGenreTag>([
  "action", "comedy", "romance", "horror", "drama", "thriller",
  "sci-fi", "animation", "adventure", "fantasy", "documentary",
]);

export function scoreConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= 0.8) return "high";
  if (score >= 0.5) return "medium";
  if (score > 0) return "low";
  return "none";
}

export function verificationStatusFromConfidence(level: ConfidenceLevel): VerificationStatus {
  if (level === "high") return "verified";
  if (level === "medium") return "needs_review";
  return "unidentified";
}

function normalizeTitleForCompare(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
}

function buildHeuristicQuery(candidate: DiscoveryCandidate): string | null {
  const combined = `${candidate.title} ${candidate.caption}`
    .replace(/#[a-z0-9_]+/gi, " ")
    .replace(
      /\b(movie|film|scene|clip|short|shorts|reel|reels|best|epic|amazing|funny|sad|romantic|fight|action|ending|part\s*\d+|hd|4k|fyp|viral|trending|edit|pov|when|that|moment|in|from|the|a|an|of|to|on|at)\b/gi,
      " ",
    )
    .replace(/[|•\-–—:()[\]{}"'!?,.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (combined.length < 3) return null;
  return combined.slice(0, 70);
}

async function askLlmToIdentify(
  candidate: DiscoveryCandidate,
): Promise<{ guess: LlmGuess | null; status: AiProviderStatus }> {
  const aiConfig = getAiProviderConfig();
  if (!aiConfig) return { guess: null, status: "unconfigured" };

  const prompt = [
    "You are SosoNet's Movie Scene Identification Engine.",
    "Given metadata from a short social video clip (NOT a trailer), identify which real movie or TV series this scene likely belongs to.",
    "Return ONLY valid JSON matching this shape (no markdown fences):",
    `{"guessedTitle": string|null, "guessedYear": number|null, "mediaType": "movie"|"tv"|"unknown", "confidence": number (0 to 1), "detectedLanguage": string|null, "suggestedCaption": string|null, "suggestedGenres": string[], "reasoning": string}`,
    "RULES:",
    "- NEVER guess randomly. If the scene cannot be identified reliably, return guessedTitle: null and confidence: 0.1.",
    "- Understand captions even if the title is omitted, misspelled, or written in Kiswahili/English/other languages.",
    "- Only choose genres from: action, comedy, romance, horror, drama, thriller, sci-fi, animation, adventure, fantasy, documentary.",
    "",
    `Title: ${candidate.title}`,
    `Caption: ${candidate.caption}`,
    `Hashtags: ${candidate.hashtags.join(", ")}`,
    `Transcript/Subtitles: ${candidate.transcript ?? "(none provided)"}`,
    `Creator: ${candidate.creatorName} (${candidate.creatorHandle ?? ""})`,
  ].join("\n");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14_000);
  try {
    let rawText = "";
    if (aiConfig.provider === "gemini") {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(aiConfig.model)}:generateContent?key=${encodeURIComponent(aiConfig.apiKey)}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 320 },
        }),
      });
      if (!res.ok) {
        if (res.status === 429) return { guess: null, status: "rate_limited" };
        return { guess: null, status: "unavailable" };
      }
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      rawText = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    } else {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${aiConfig.apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: aiConfig.model,
          temperature: 0.1,
          max_tokens: 320,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) {
        if (res.status === 429) return { guess: null, status: "rate_limited" };
        return { guess: null, status: "unavailable" };
      }
      const json = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      rawText = json.choices?.[0]?.message?.content ?? "";
    }

    const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned) as Partial<LlmGuess>;
    const validGenres = Array.isArray(parsed.suggestedGenres)
      ? parsed.suggestedGenres
          .map((g) => String(g).toLowerCase() as ReelGenreTag)
          .filter((g) => VALID_GENRES.has(g))
      : [];

    return {
      status: "ok",
      guess: {
        guessedTitle:
          typeof parsed.guessedTitle === "string" && parsed.guessedTitle.trim()
            ? parsed.guessedTitle.trim()
            : null,
        guessedYear: typeof parsed.guessedYear === "number" ? parsed.guessedYear : null,
        mediaType:
          parsed.mediaType === "movie" || parsed.mediaType === "tv" ? parsed.mediaType : "unknown",
        confidence:
          typeof parsed.confidence === "number" ? Math.max(0, Math.min(1, parsed.confidence)) : 0,
        detectedLanguage:
          typeof parsed.detectedLanguage === "string" ? parsed.detectedLanguage : null,
        suggestedCaption:
          typeof parsed.suggestedCaption === "string" ? parsed.suggestedCaption.slice(0, 280) : null,
        suggestedGenres: validGenres,
        reasoning: typeof parsed.reasoning === "string" ? parsed.reasoning : "Analyzed by AI.",
      },
    };
  } catch {
    return { guess: null, status: "unavailable" };
  } finally {
    clearTimeout(timeout);
  }
}

function scoreTmdbCandidate(
  item: MediaSummary,
  queryTitle: string,
  expectedYear: number | null,
  clipText: string,
  llmConfidence: number | null,
  castNames: string[] = [],
  expectedGenres: ReelGenreTag[] = [],
): { score: number; castMatches: string[]; genreMatch: boolean } {
  const normItem = normalizeTitleForCompare(item.title);
  const normOrig = normalizeTitleForCompare(item.originalTitle);
  const normQuery = normalizeTitleForCompare(queryTitle);
  const normClip = normalizeTitleForCompare(clipText);

  let score = 0;
  if (normItem === normQuery || normOrig === normQuery) {
    score = 0.72;
  } else if (normQuery.length >= 4 && (normItem.includes(normQuery) || normQuery.includes(normItem))) {
    score = 0.56;
  } else {
    score = 0.35;
  }

  // Bonus if movie title appears verbatim inside clip metadata
  if (normItem.length >= 4 && normClip.includes(normItem)) {
    score += 0.14;
  }

  // Bonus if release year agrees
  const itemYear = item.releaseDate ? Number.parseInt(item.releaseDate.slice(0, 4), 10) : null;
  if (expectedYear && itemYear && Math.abs(expectedYear - itemYear) <= 1) {
    score += 0.1;
  }

  // Disambiguate identically named movies using TMDB cast names
  const castMatches: string[] = [];
  for (const name of castNames) {
    const normName = normalizeTitleForCompare(name);
    if (normName.length >= 4 && normClip.includes(normName)) {
      castMatches.push(name);
    }
  }
  if (castMatches.length > 0) {
    score += Math.min(0.22, castMatches.length * 0.11);
  }

  // Small bonus when clip genre agrees with TMDB genre
  const itemGenres = mapGenreIdsToSlugs(item.genreIds);
  const genreMatch =
    expectedGenres.length > 0 && expectedGenres.some((g) => itemGenres.includes(g));
  if (genreMatch) {
    score += 0.05;
  }

  // Combine conservatively with LLM confidence if available
  if (llmConfidence !== null) {
    score = score * 0.55 + llmConfidence * 0.45;
  }

  return {
    score: Math.max(0, Math.min(0.99, Number(score.toFixed(3)))),
    castMatches,
    genreMatch,
  };
}

/**
 * Identifies the movie or TV series behind a discovered short clip.
 * - Uses LLM analysis (when GEMINI_API_KEY / OPENAI_API_KEY is configured)
 * - Grounds every match in real TMDB records (NEVER fabricates a TMDB ID)
 * - Uses conservative confidence thresholds:
 *     >= 0.80 -> high (eligible for auto-match)
 *     0.50 - 0.79 -> medium (admin review required)
 *     < 0.50 -> low (unidentified — never auto-published as verified)
 */
export async function identifyMovieForClip(
  candidate: DiscoveryCandidate,
): Promise<AiIdentificationResult> {
  const detectedLang = detectMessageLanguage(`${candidate.title} ${candidate.caption}`);

  // If the curator explicitly linked a verified TMDB movie/TV record, honor it with high confidence
  if (candidate.explicitLinkedMedia && candidate.explicitLinkedMedia.movieId > 0) {
    const linked = candidate.explicitLinkedMedia;
    const match: MovieMatchCandidate = {
      mediaType: linked.mediaType,
      tmdbId: linked.movieId,
      title: linked.title,
      originalTitle: linked.title,
      year: linked.year,
      rating: linked.rating,
      overview: "",
      posterPath: linked.posterPath,
      backdropPath: linked.backdropPath,
      originalLanguage: detectedLang,
      genreIds: [],
      genreSlugs: candidate.explicitGenres ?? [],
      castNames: [],
      score: 0.98,
      href: linked.href,
    };
    return {
      confidence: 0.98,
      confidenceLevel: "high",
      verificationStatus: "verified",
      matched: match,
      candidates: [match],
      detectedLanguage: detectedLang,
      suggestedCaption: candidate.caption || null,
      suggestedGenres: candidate.explicitGenres ?? [],
      reasoning: "Matched directly from administrator/creator-verified TMDB link.",
      evidence: [`Explicit TMDB ${linked.mediaType} link #${linked.movieId} (${linked.title})`],
      usedLlm: false,
      aiProviderStatus: "unconfigured",
    };
  }

  const llmResponse = await askLlmToIdentify(candidate);
  const llmGuess = llmResponse.guess;
  const aiStatusNote =
    llmResponse.status === "rate_limited"
      ? " AI provider rate-limited (HTTP 429); used TMDB metadata matching fallback."
      : llmResponse.status === "unavailable"
        ? " AI provider temporarily unavailable (e.g. HTTP 503); used TMDB metadata matching fallback."
        : "";
  const queryTitle = llmGuess?.guessedTitle ?? buildHeuristicQuery(candidate);
  const provider = getMediaProvider();

  if (!queryTitle || !provider.isConfigured()) {
    const evidence: string[] = [];
    if (!provider.isConfigured()) evidence.push("TMDB API not configured");
    if (!queryTitle) evidence.push("No clear movie or TV title extracted from metadata");
    if (llmResponse.status !== "ok") evidence.push(`AI status: ${llmResponse.status}`);
    return {
      confidence: 0,
      confidenceLevel: "none",
      verificationStatus: "unidentified",
      matched: null,
      candidates: [],
      detectedLanguage: llmGuess?.detectedLanguage ?? detectedLang,
      suggestedCaption: llmGuess?.suggestedCaption ?? null,
      suggestedGenres: llmGuess?.suggestedGenres ?? candidate.explicitGenres ?? [],
      reasoning:
        (!provider.isConfigured()
          ? "TMDB metadata provider is not configured on this server; cannot verify movie matches."
          : "Insufficient metadata to identify a movie confidently without visual recognition credentials.") +
        aiStatusNote,
      evidence,
      usedLlm: Boolean(llmGuess),
      aiProviderStatus: llmResponse.status,
    };
  }

  try {
    const search = await provider.searchMulti(queryTitle, 1);
    const mediaResults = search.results.filter(
      (item): item is MediaSummary => item.mediaType === "movie" || item.mediaType === "tv",
    );

    if (mediaResults.length === 0) {
      return {
        confidence: 0,
        confidenceLevel: "none",
        verificationStatus: "unidentified",
        matched: null,
        candidates: [],
        detectedLanguage: llmGuess?.detectedLanguage ?? detectedLang,
        suggestedCaption: llmGuess?.suggestedCaption ?? null,
        suggestedGenres: llmGuess?.suggestedGenres ?? candidate.explicitGenres ?? [],
        reasoning: `No TMDB match found for extracted title "${queryTitle}".${aiStatusNote}`,
        evidence: [`Searched TMDB for "${queryTitle}" — 0 matching titles`],
        usedLlm: Boolean(llmGuess),
        aiProviderStatus: llmResponse.status,
      };
    }

    const clipText = `${candidate.title} ${candidate.caption} ${candidate.hashtags.join(" ")}`;
    const yearMatch = /\b(19[5-9]\d|20[0-2]\d)\b/.exec(clipText);
    const expectedYear =
      llmGuess?.guessedYear ?? (yearMatch ? Number.parseInt(yearMatch[1]!, 10) : null);
    const expectedGenres =
      candidate.explicitGenres && candidate.explicitGenres.length > 0
        ? candidate.explicitGenres
        : (llmGuess?.suggestedGenres ?? []);

    const topSlice = mediaResults.slice(0, 5);
    // When multiple candidates share the same or near-same title, fetch cast credits to disambiguate accurately
    const normQuery = normalizeTitleForCompare(queryTitle);
    const exactTitleMatches = topSlice.filter(
      (item) =>
        normalizeTitleForCompare(item.title) === normQuery ||
        normalizeTitleForCompare(item.originalTitle) === normQuery,
    );
    const castByKey = new Map<string, string[]>();
    if (exactTitleMatches.length > 1) {
      const creditLookups = await Promise.allSettled(
        exactTitleMatches.slice(0, 4).map(async (item) => {
          const detail =
            item.mediaType === "movie"
              ? await provider.getMovieDetail(item.id)
              : await provider.getTvDetail(item.id);
          return {
            key: `${item.mediaType}:${item.id}`,
            castNames: detail.cast.slice(0, 8).map((c) => c.name),
          };
        }),
      );
      for (const lookup of creditLookups) {
        if (lookup.status === "fulfilled") {
          castByKey.set(lookup.value.key, lookup.value.castNames);
        }
      }
    }

    const castEvidenceByKey = new Map<string, string[]>();
    const candidates: MovieMatchCandidate[] = topSlice
      .map((item) => {
        const key = `${item.mediaType}:${item.id}`;
        const castNames = castByKey.get(key) ?? [];
        const scored = scoreTmdbCandidate(
          item,
          queryTitle,
          expectedYear,
          clipText,
          llmGuess ? llmGuess.confidence : null,
          castNames,
          expectedGenres,
        );
        if (scored.castMatches.length > 0) {
          castEvidenceByKey.set(key, scored.castMatches);
        }
        return {
          mediaType: item.mediaType,
          tmdbId: item.id,
          title: item.title,
          originalTitle: item.originalTitle,
          year: item.releaseDate ? item.releaseDate.slice(0, 4) : "TBA",
          rating: item.rating,
          overview: item.overview,
          posterPath: item.posterPath,
          backdropPath: item.backdropPath,
          originalLanguage: item.originalLanguage,
          genreIds: item.genreIds,
          genreSlugs: mapGenreIdsToSlugs(item.genreIds),
          castNames,
          score: scored.score,
          href: `/${item.mediaType}/${item.id}`,
        };
      })
      .sort((a, b) => b.score - a.score);

    const top = candidates[0]!;
    const topCastMatches = castEvidenceByKey.get(`${top.mediaType}:${top.tmdbId}`) ?? [];
    const confidenceLevel = scoreConfidenceLevel(top.score);
    const verificationStatus = verificationStatusFromConfidence(confidenceLevel);
    const evidence: string[] = [
      `TMDB ${top.mediaType} #${top.tmdbId}: "${top.title}" (${top.year})`,
      `Query source: ${llmGuess?.guessedTitle ? "AI extraction" : "metadata heuristic"} ("${queryTitle}")`,
      `Confidence score: ${top.score.toFixed(2)} (${confidenceLevel})`,
    ];
    if (topCastMatches.length > 0) {
      evidence.push(`Cast verified in clip metadata: ${topCastMatches.join(", ")}`);
    }
    if (normalizeTitleForCompare(clipText).includes(normalizeTitleForCompare(top.title))) {
      evidence.push("Title appears verbatim in clip metadata");
    }
    if (expectedYear && top.year === String(expectedYear)) {
      evidence.push(`Release year agrees (${top.year})`);
    }
    if (candidate.transcript) {
      evidence.push("Transcript/subtitles included in analysis");
    }
    if (llmResponse.status !== "ok") {
      evidence.push(`AI status: ${llmResponse.status}`);
    }

    return {
      confidence: top.score,
      confidenceLevel,
      verificationStatus,
      matched: confidenceLevel === "none" ? null : top,
      candidates,
      detectedLanguage: llmGuess?.detectedLanguage ?? top.originalLanguage ?? detectedLang,
      suggestedCaption: llmGuess?.suggestedCaption ?? null,
      suggestedGenres:
        top.genreSlugs.length > 0
          ? top.genreSlugs
          : (llmGuess?.suggestedGenres ?? candidate.explicitGenres ?? []),
      reasoning:
        (llmGuess?.reasoning ??
          `Metadata match against TMDB for "${queryTitle}" (score ${top.score.toFixed(2)}).`) +
        aiStatusNote,
      evidence,
      usedLlm: Boolean(llmGuess),
      aiProviderStatus: llmResponse.status,
    };
  } catch {
    return {
      confidence: 0,
      confidenceLevel: "none",
      verificationStatus: "unidentified",
      matched: null,
      candidates: [],
      detectedLanguage: detectedLang,
      suggestedCaption: null,
      suggestedGenres: candidate.explicitGenres ?? [],
      reasoning: `TMDB lookup failed during identification; marked unidentified for retry.${aiStatusNote}`,
      evidence: ["TMDB lookup error during identification"],
      usedLlm: Boolean(llmGuess),
      aiProviderStatus: llmResponse.status,
    };
  }
}
