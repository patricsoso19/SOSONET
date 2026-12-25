import { z } from "zod";

export const mediaTypeSchema = z.enum(["movie", "tv"]);

export const userMediaEntrySchema = z.object({
  id: z.number().int().positive(),
  mediaType: mediaTypeSchema,
  title: z.string().min(1).max(240),
  posterPath: z.string().nullable().default(null),
  backdropPath: z.string().nullable().default(null),
  releaseDate: z.string().nullable().default(null),
  rating: z.number().min(0).max(10).default(0),
  genreIds: z.array(z.number().int().positive()).max(12).default([]),
  href: z.string().max(240).optional(),
  addedAt: z.number().int().positive(),
  // Optional playback progress fields
  progressPercent: z.number().min(0).max(100).optional(),
  completed: z.boolean().optional(),
  lastPositionSeconds: z.number().min(0).optional(),
  durationSeconds: z.number().min(0).optional(),
});

export type UserMediaEntry = z.infer<typeof userMediaEntrySchema>;

export const userPreferencesSchema = z.object({
  favoriteGenres: z.array(z.number().int().positive()).max(20).default([]),
  preferredLanguages: z.array(z.string().regex(/^[a-z]{2}$/)).max(12).default(["en"]),
  preferredCategories: z
    .array(z.enum(["movies", "series", "k-drama", "tv-shows"]))
    .max(6)
    .default(["movies", "series"]),
});

export type UserPreferences = z.infer<typeof userPreferencesSchema>;

export const linkedProviderSchema = z.object({
  provider: z.enum(["google", "apple"]),
  providerAccountId: z.string().min(1).max(255),
  email: z.string().email().nullable().default(null),
  linkedAt: z.string(),
});

export type LinkedProvider = z.infer<typeof linkedProviderSchema>;

export interface UserRecord {
  id: string;
  fullName: string;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  phoneVerified: boolean;
  passwordHash: string | null;
  avatarUrl: string | null;
  linkedProviders: LinkedProvider[];
  watchlist: UserMediaEntry[];
  favorites: UserMediaEntry[];
  history: UserMediaEntry[];
  searchHistory: { query: string; searchedAt: number }[];
  preferences: UserPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  expiresAt: number;
  createdAt: string;
  userAgent: string | null;
}

export interface VerificationTokenRecord {
  tokenHash: string;
  userId: string;
  purpose: "email_verify" | "password_reset";
  expiresAt: number;
  used: boolean;
  createdAt: string;
}

export interface PhoneOtpRecord {
  id: string;
  phone: string;
  codeHash: string;
  fullName: string | null;
  expiresAt: number;
  attempts: number;
  verified: boolean;
  createdAt: string;
}

export interface UsersDatabaseFile {
  version: 1;
  users: UserRecord[];
  sessions: SessionRecord[];
  verificationTokens: VerificationTokenRecord[];
  phoneOtps: PhoneOtpRecord[];
}

export interface PublicUserProfile {
  id: string;
  fullName: string;
  email: string | null;
  emailVerified: boolean;
  phone: string | null;
  phoneVerified: boolean;
  avatarUrl: string | null;
  linkedProviders: ("google" | "apple")[];
  hasPassword: boolean;
  preferences: UserPreferences;
  counts: {
    watchlist: number;
    favorites: number;
    history: number;
    continueWatching: number;
  };
  createdAt: string;
  updatedAt: string;
}

export const registerEmailSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
    email: z.string().trim().email("Please enter a valid email address.").max(180),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .max(128)
      .regex(/[a-zA-Z]/, "Password must include at least one letter.")
      .regex(/[0-9]/, "Password must include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const loginEmailSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(180),
  password: z.string().min(1, "Password is required.").max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(180),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16).max(200),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .max(128)
      .regex(/[a-zA-Z]/, "Password must include at least one letter.")
      .regex(/[0-9]/, "Password must include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const phoneRequestOtpSchema = z.object({
  phone: z.string().trim().min(7, "Please enter a valid phone number.").max(24),
  defaultCountryCode: z.string().regex(/^\+\d{1,3}$/).default("+255"),
  fullName: z.string().trim().min(2).max(120).optional(),
});

export const phoneVerifyOtpSchema = z.object({
  phone: z.string().trim().min(7).max(24),
  defaultCountryCode: z.string().regex(/^\+\d{1,3}$/).default("+255"),
  code: z.string().trim().regex(/^\d{6}$/, "Please enter the 6-digit verification code."),
  fullName: z.string().trim().min(2).max(120).optional(),
});

/**
 * Normalizes international phone numbers to E.164 format.
 * Handles Tanzania (+255) local format (e.g. 0712345678 -> +255712345678) cleanly.
 */
export function normalizePhoneNumber(
  rawInput: string,
  defaultCountryCode = "+255",
): string | null {
  const cleaned = rawInput.replace(/[\s\-().]/g, "");
  if (!cleaned) return null;

  let candidate = cleaned;
  if (candidate.startsWith("00")) {
    candidate = `+${candidate.slice(2)}`;
  } else if (candidate.startsWith("0") && defaultCountryCode === "+255") {
    candidate = `+255${candidate.slice(1)}`;
  } else if (!candidate.startsWith("+")) {
    if (defaultCountryCode === "+255" && candidate.startsWith("255")) {
      candidate = `+${candidate}`;
    } else {
      candidate = `${defaultCountryCode}${candidate}`;
    }
  }

  // Strict E.164 format check
  if (!/^\+[1-9]\d{6,14}$/.test(candidate)) {
    return null;
  }
  // Extra guard for Tanzania mobile numbers (+255 followed by 9 digits)
  if (candidate.startsWith("+255") && candidate.length !== 13) {
    return null;
  }
  return candidate;
}

export function toPublicUserProfile(user: UserRecord): PublicUserProfile {
  const continueWatching = user.history.filter(
    (item) => !item.completed && (item.progressPercent ?? 0) > 0 && (item.progressPercent ?? 0) < 95,
  ).length;

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    emailVerified: user.emailVerified,
    phone: user.phone,
    phoneVerified: user.phoneVerified,
    avatarUrl: user.avatarUrl,
    linkedProviders: user.linkedProviders.map((p) => p.provider),
    hasPassword: Boolean(user.passwordHash),
    preferences: user.preferences,
    counts: {
      watchlist: user.watchlist.length,
      favorites: user.favorites.length,
      history: user.history.length,
      continueWatching,
    },
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
