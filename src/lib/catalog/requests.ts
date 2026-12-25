import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const titleRequestInputSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters.").max(160),
  mediaType: z.enum(["movie", "tv", "unknown"]).default("unknown"),
  note: z.string().trim().max(400).optional(),
});

export const titleRequestSchema = titleRequestInputSchema.extend({
  id: z.string(),
  requestedByUserId: z.string().nullable(),
  createdAt: z.string(),
  status: z.enum(["open", "reviewed", "added"]).default("open"),
});

export type TitleRequest = z.infer<typeof titleRequestSchema>;

interface RequestsFile {
  version: 1;
  requests: TitleRequest[];
}

function getRequestsPath(): string {
  const baseDir = process.env.SOSONET_DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(baseDir, "sosonet-requests.json");
}

async function readRequestsFile(): Promise<RequestsFile> {
  try {
    const raw = await readFile(getRequestsPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<RequestsFile>;
    if (Array.isArray(parsed.requests)) {
      return { version: 1, requests: parsed.requests };
    }
  } catch {
    // Missing or unreadable file defaults to empty list
  }
  return { version: 1, requests: [] };
}

async function writeRequestsFile(data: RequestsFile): Promise<void> {
  const filePath = getRequestsPath();
  await mkdir(path.dirname(filePath), { recursive: true });
  const temp = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(temp, JSON.stringify(data, null, 2), "utf8");
  await rename(temp, filePath);
}

export async function listTitleRequests(): Promise<TitleRequest[]> {
  const file = await readRequestsFile();
  return [...file.requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createTitleRequest(
  input: z.infer<typeof titleRequestInputSchema>,
  requestedByUserId: string | null = null,
): Promise<TitleRequest> {
  const file = await readRequestsFile();
  const normalized = input.title.trim().toLowerCase();
  const duplicate = file.requests.find(
    (r) =>
      r.status === "open" &&
      r.title.trim().toLowerCase() === normalized &&
      r.mediaType === input.mediaType,
  );
  if (duplicate) return duplicate;

  const entry: TitleRequest = {
    id: randomUUID().slice(0, 12),
    title: input.title.trim(),
    mediaType: input.mediaType,
    note: input.note?.trim() || undefined,
    requestedByUserId,
    createdAt: new Date().toISOString(),
    status: "open",
  };
  file.requests.unshift(entry);
  if (file.requests.length > 500) {
    file.requests = file.requests.slice(0, 500);
  }
  await writeRequestsFile(file);
  return entry;
}
