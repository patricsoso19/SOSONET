import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { SourcePlatform } from "./types";

interface SourcesConfigFile {
  version: 1;
  enabled: Partial<Record<SourcePlatform, boolean>>;
  updatedAt: string | null;
}

const DEFAULT_ENABLED: Record<SourcePlatform, boolean> = {
  youtube_shorts_api: true,
  tiktok_official_api: false,
  instagram_graph_api: false,
  facebook_video_api: false,
  licensed_provider: true,
  creator_upload: true,
  admin_curated: true,
};

function getConfigPath(): string {
  const baseDir = process.env.SOSONET_DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(baseDir, "sosonet-reels-sources.json");
}

async function readConfigFile(): Promise<SourcesConfigFile> {
  try {
    const raw = await readFile(getConfigPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<SourcesConfigFile>;
    return {
      version: 1,
      enabled: parsed.enabled && typeof parsed.enabled === "object" ? parsed.enabled : {},
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return { version: 1, enabled: {}, updatedAt: null };
  }
}

async function writeConfigFile(data: SourcesConfigFile): Promise<void> {
  const filePath = getConfigPath();
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, JSON.stringify(data, null, 2), "utf8");
  await rename(tempPath, filePath);
}

let writeLock: Promise<unknown> = Promise.resolve();
function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeLock.then(fn, fn);
  writeLock = run.catch(() => {});
  return run;
}

export async function getSourceEnabledMap(): Promise<Record<SourcePlatform, boolean>> {
  const file = await readConfigFile();
  return {
    ...DEFAULT_ENABLED,
    ...file.enabled,
  };
}

export async function isSourceEnabled(platform: SourcePlatform): Promise<boolean> {
  const map = await getSourceEnabledMap();
  return map[platform] !== false;
}

export async function setSourceEnabled(
  platform: SourcePlatform,
  enabled: boolean,
): Promise<Record<SourcePlatform, boolean>> {
  return withWriteLock(async () => {
    const file = await readConfigFile();
    file.enabled = {
      ...file.enabled,
      [platform]: enabled,
    };
    file.updatedAt = new Date().toISOString();
    await writeConfigFile(file);
    return {
      ...DEFAULT_ENABLED,
      ...file.enabled,
    };
  });
}
