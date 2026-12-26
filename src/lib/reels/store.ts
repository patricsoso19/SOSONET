import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ReelComment, SavedReelSummary } from "./types";
import { readReelsDocument, writeReelsDocument } from "./storage-adapter";

interface StoredReelComment {
  id: string;
  reelId: string;
  userId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

interface ReelsEngagementDb {
  version: 1;
  likes: Record<string, string[]>;
  saves: Record<string, SavedReelSummary[]>;
  comments: Record<string, StoredReelComment[]>;
}

const EMPTY_DB: ReelsEngagementDb = {
  version: 1,
  likes: {},
  saves: {},
  comments: {},
};

function getDbPath(): string {
  const baseDir = process.env.SOSONET_DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(baseDir, "sosonet-reels-engagement.json");
}

async function readDb(): Promise<ReelsEngagementDb> {
  const remote = await readReelsDocument<ReelsEngagementDb>("engagement");
  if (remote && typeof remote === "object") {
    return {
      version: 1,
      likes: remote.likes && typeof remote.likes === "object" ? remote.likes : {},
      saves: remote.saves && typeof remote.saves === "object" ? remote.saves : {},
      comments: remote.comments && typeof remote.comments === "object" ? remote.comments : {},
    };
  }
  try {
    const raw = await readFile(getDbPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<ReelsEngagementDb>;
    return {
      version: 1,
      likes: parsed.likes && typeof parsed.likes === "object" ? parsed.likes : {},
      saves: parsed.saves && typeof parsed.saves === "object" ? parsed.saves : {},
      comments: parsed.comments && typeof parsed.comments === "object" ? parsed.comments : {},
    };
  } catch {
    return { ...EMPTY_DB, likes: {}, saves: {}, comments: {} };
  }
}

async function writeDb(db: ReelsEngagementDb): Promise<void> {
  if (await writeReelsDocument("engagement", db)) return;
  const filePath = getDbPath();
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, JSON.stringify(db, null, 2), "utf8");
  await rename(tempPath, filePath);
}

let writeLock: Promise<unknown> = Promise.resolve();
function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeLock.then(fn, fn);
  writeLock = run.catch(() => {});
  return run;
}

export async function getReelEngagementSnapshot(userId: string | null): Promise<{
  likeCounts: Record<string, number>;
  likedReelIds: Set<string>;
  savedReelIds: Set<string>;
  saveCounts: Record<string, number>;
  commentCounts: Record<string, number>;
}> {
  const db = await readDb();
  const likeCounts: Record<string, number> = {};
  const likedReelIds = new Set<string>();
  const savedReelIds = new Set<string>();
  const saveCounts: Record<string, number> = {};
  const commentCounts: Record<string, number> = {};

  for (const [reelId, users] of Object.entries(db.likes)) {
    const list = Array.isArray(users) ? users : [];
    likeCounts[reelId] = list.length;
    if (userId && list.includes(userId)) {
      likedReelIds.add(reelId);
    }
  }

  for (const [reelId, comments] of Object.entries(db.comments)) {
    commentCounts[reelId] = Array.isArray(comments) ? comments.length : 0;
  }

  for (const [savedUserId, list] of Object.entries(db.saves)) {
    if (!Array.isArray(list)) continue;
    for (const saved of list) {
      saveCounts[saved.id] = (saveCounts[saved.id] ?? 0) + 1;
      if (userId && savedUserId === userId) {
        savedReelIds.add(saved.id);
      }
    }
  }

  return { likeCounts, likedReelIds, savedReelIds, saveCounts, commentCounts };
}

export async function toggleReelLike(
  reelId: string,
  userId: string,
  forceLike?: boolean,
): Promise<{ liked: boolean; likeCount: number }> {
  return withWriteLock(async () => {
    const db = await readDb();
    const current = Array.isArray(db.likes[reelId]) ? [...db.likes[reelId]!] : [];
    const exists = current.includes(userId);

    let liked: boolean;
    let next: string[];
    if (forceLike === true) {
      liked = true;
      next = exists ? current : [...current, userId];
    } else if (exists) {
      liked = false;
      next = current.filter((id) => id !== userId);
    } else {
      liked = true;
      next = [...current, userId];
    }

    db.likes[reelId] = next;
    await writeDb(db);
    return { liked, likeCount: next.length };
  });
}

export async function getUserSavedReels(userId: string): Promise<SavedReelSummary[]> {
  const db = await readDb();
  const list = Array.isArray(db.saves[userId]) ? db.saves[userId]! : [];
  return [...list].sort((a, b) => b.savedAt - a.savedAt);
}

export async function toggleSavedReel(
  userId: string,
  reel: Omit<SavedReelSummary, "savedAt">,
): Promise<{ saved: boolean; savedReels: SavedReelSummary[] }> {
  return withWriteLock(async () => {
    const db = await readDb();
    const current = Array.isArray(db.saves[userId]) ? [...db.saves[userId]!] : [];
    const exists = current.some((r) => r.id === reel.id);

    const next = exists
      ? current.filter((r) => r.id !== reel.id)
      : [{ ...reel, savedAt: Date.now() }, ...current].slice(0, 200);

    db.saves[userId] = next;
    await writeDb(db);
    return { saved: !exists, savedReels: next };
  });
}

export async function listReelComments(
  reelId: string,
  currentUserId: string | null,
): Promise<ReelComment[]> {
  const db = await readDb();
  const list = Array.isArray(db.comments[reelId]) ? db.comments[reelId]! : [];
  return [...list]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((c) => ({
      ...c,
      canDelete: Boolean(currentUserId && c.userId === currentUserId),
    }));
}

export async function addReelComment(input: {
  reelId: string;
  userId: string;
  authorName: string;
  body: string;
}): Promise<ReelComment> {
  return withWriteLock(async () => {
    const db = await readDb();
    const current = Array.isArray(db.comments[input.reelId]) ? [...db.comments[input.reelId]!] : [];
    const record: StoredReelComment = {
      id: randomUUID(),
      reelId: input.reelId,
      userId: input.userId,
      authorName: input.authorName,
      body: input.body,
      createdAt: new Date().toISOString(),
    };
    current.unshift(record);
    db.comments[input.reelId] = current.slice(0, 500);
    await writeDb(db);
    return { ...record, canDelete: true };
  });
}

export async function deleteReelComment(input: {
  reelId: string;
  commentId: string;
  userId: string;
}): Promise<"deleted" | "not_found" | "forbidden"> {
  return withWriteLock(async () => {
    const db = await readDb();
    const current = Array.isArray(db.comments[input.reelId]) ? db.comments[input.reelId]! : [];
    const target = current.find((c) => c.id === input.commentId);
    if (!target) return "not_found";
    if (target.userId !== input.userId) return "forbidden";

    db.comments[input.reelId] = current.filter((c) => c.id !== input.commentId);
    await writeDb(db);
    return "deleted";
  });
}
