import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  catalogFileSchema,
  type CatalogFile,
  type ManagedTitle,
  type ManagedTitleInput,
} from "./types";
import type { MediaType } from "@/lib/media-provider/types";
import { OPEN_MOVIE_DOWNLOADS } from "./open-movie-downloads";

function getCatalogFilePath(): string {
  const baseDir = process.env.SOSONET_DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(baseDir, "sosonet-catalog.json");
}

async function readCatalogFile(): Promise<CatalogFile> {
  const filePath = getCatalogFilePath();
  try {
    const raw = await readFile(filePath, "utf8");
    const parsedJson: unknown = JSON.parse(raw);
    const parsed = catalogFileSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return { version: 1, titles: [] };
    }
    return parsed.data;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === "ENOENT") {
      return { version: 1, titles: [] };
    }
    return { version: 1, titles: [] };
  }
}

async function writeCatalogFile(data: CatalogFile): Promise<void> {
  const filePath = getCatalogFilePath();
  const dir = path.dirname(filePath);
  await mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, JSON.stringify(data, null, 2), "utf8");
  await rename(tempPath, filePath);
}

export async function listManagedTitles(): Promise<ManagedTitle[]> {
  const file = await readCatalogFile();
  return [...file.titles].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listPublishedManagedTitles(): Promise<ManagedTitle[]> {
  const managed = await listManagedTitles();
  const managedIds = new Set(managed.map((entry) => entry.id));
  const seeded = OPEN_MOVIE_DOWNLOADS.filter((entry) => !managedIds.has(entry.id));
  return [...managed, ...seeded]
    .filter((entry) => entry.availabilityStatus !== "draft")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getManagedTitleById(id: string): Promise<ManagedTitle | null> {
  const file = await readCatalogFile();
  return file.titles.find((entry) => entry.id === id) ?? OPEN_MOVIE_DOWNLOADS.find((entry) => entry.id === id) ?? null;
}

export async function findOverrideByTmdb(
  mediaType: MediaType,
  tmdbId: number,
): Promise<ManagedTitle | null> {
  const file = await readCatalogFile();
  return (
    file.titles.find(
      (entry) => entry.mediaType === mediaType && entry.tmdbId === tmdbId,
    ) ?? null
  );
}

export async function createManagedTitle(input: ManagedTitleInput): Promise<ManagedTitle> {
  const file = await readCatalogFile();
  const now = new Date().toISOString();

  // If creating an entry tied to an existing TMDB title, reject duplicates clearly
  if (input.tmdbId) {
    const duplicate = file.titles.find(
      (t) => t.mediaType === input.mediaType && t.tmdbId === input.tmdbId,
    );
    if (duplicate) {
      throw new Error(
        `A managed record already exists for TMDB ${input.mediaType} #${input.tmdbId}. Edit that entry instead.`,
      );
    }
  }

  const record: ManagedTitle = {
    ...input,
    id: randomUUID().slice(0, 12),
    releaseDate: input.releaseDate ?? `${input.releaseYear}-01-01`,
    createdAt: now,
    updatedAt: now,
  };

  file.titles.unshift(record);
  await writeCatalogFile(file);
  return record;
}

export async function updateManagedTitle(
  id: string,
  input: ManagedTitleInput,
): Promise<ManagedTitle | null> {
  const file = await readCatalogFile();
  const idx = file.titles.findIndex((entry) => entry.id === id);
  if (idx === -1) return null;

  const existing = file.titles[idx]!;
  if (input.tmdbId) {
    const duplicate = file.titles.find(
      (t) => t.id !== id && t.mediaType === input.mediaType && t.tmdbId === input.tmdbId,
    );
    if (duplicate) {
      throw new Error(
        `Another record already tracks TMDB ${input.mediaType} #${input.tmdbId}.`,
      );
    }
  }

  const updated: ManagedTitle = {
    ...existing,
    ...input,
    id: existing.id,
    releaseDate: input.releaseDate ?? `${input.releaseYear}-01-01`,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  file.titles[idx] = updated;
  await writeCatalogFile(file);
  return updated;
}

export async function deleteManagedTitle(id: string): Promise<boolean> {
  const file = await readCatalogFile();
  const nextTitles = file.titles.filter((entry) => entry.id !== id);
  if (nextTitles.length === file.titles.length) return false;
  await writeCatalogFile({ version: 1, titles: nextTitles });
  return true;
}
