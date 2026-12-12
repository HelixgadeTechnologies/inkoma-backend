import { apiClient } from "@/src/services/api";
import { StoryComment } from "@/types";

export interface CommentPayload {
  content: string;
  chapterNumber?: number;
  nodeId?: string;
  parentCommentId?: string;
}

export interface GetCommentsOptions {
  chapterNumber?: number;
  page?: number;
  limit?: number;
}

const DUPLICATE_COMMENT_COOLDOWN_MS = 60_000;
const inFlightCommentPosts = new Map<string, Promise<StoryComment | null>>();
const recentCommentPosts = new Map<string, { timestamp: number; commentId: string }>();

function buildCommentDedupKey(storyId: string, payload: CommentPayload): string {
  const normalizedContent = payload.content.trim().replace(/\s+/g, " ").toLowerCase();
  const chapterScope = payload.chapterNumber ?? "story";
  const parentScope = payload.parentCommentId || "root";
  return `${storyId}:${chapterScope}:${parentScope}:${normalizedContent}`;
}

export function isCommentAuthor(
  comment: { authorId?: string; authorUsername?: string } | null | undefined,
  user: { id?: string; uid?: string } | null | undefined,
  profile: { id?: string; uid?: string; username?: string } | null | undefined
): boolean {
  if (!comment || (!user && !profile)) return false;

  const viewerIds = [user?.id, user?.uid, profile?.id, profile?.uid]
    .filter((val): val is string => Boolean(val && val.trim()))
    .map((val) => val.trim());

  const commentAuthorId = comment.authorId?.trim();
  if (commentAuthorId && viewerIds.includes(commentAuthorId)) {
    return true;
  }

  const viewerUsername = profile?.username?.trim().toLowerCase();
  const commentAuthorUsername = comment.authorUsername?.trim().toLowerCase();
  if (
    viewerUsername &&
    commentAuthorUsername &&
    viewerUsername === commentAuthorUsername
  ) {
    return true;
  }

  return false;
}

export function normalizeComment(c: any, storyIdFallback: string = ""): StoryComment {
  if (!c) return {} as StoryComment;
  const id = String(c._id || c.id || "");
  const author = c.author || {};
  const authorName =
    typeof c.authorName === "string"
      ? c.authorName
      : author.displayName || author.name || author.username || "Reader";
  const authorAvatar =
    typeof c.authorAvatar === "string"
      ? c.authorAvatar
      : author.avatarUrl || author.avatar || "";
  const authorUsername =
    typeof c.authorUsername === "string"
      ? c.authorUsername
      : typeof author === "object" && author?.username
        ? String(author.username)
        : "";

  const replies = Array.isArray(c.replies)
    ? c.replies.map((r: any) => normalizeComment(r, storyIdFallback))
    : [];

  return {
    id,
    storyId: String(c.storyId || storyIdFallback || ""),
    nodeId: c.nodeId ? String(c.nodeId) : undefined,
    authorId: String(c.authorId || author._id || author.id || ""),
    authorUsername,
    authorName,
    authorAvatar,
    content: c.content || "",
    upvotesCount: Number(c.likesCount ?? c.likes ?? c.upvotesCount ?? 0),
    hasUpvoted: Boolean(c.isLiked ?? c.hasUpvoted),
    createdAt: c.createdAt || new Date().toISOString(),
    replies,
  };
}

/**
 * 2. Story Comments & Reader Inline Comments
 * GET /api/v1/stories/:storyId/comments (Public with optional Auth)
 * Returns root comments and populated replies, likes count, and viewer's isLiked state.
 */
export async function getStoryComments(
  storyId: string,
  options: GetCommentsOptions = {}
): Promise<StoryComment[]> {
  if (!storyId) return [];
  try {
    const params: Record<string, string | number> = {};
    if (options.chapterNumber !== undefined) params.chapterNumber = options.chapterNumber;
    if (options.page) params.page = options.page;
    if (options.limit) params.limit = options.limit;

    const res = await apiClient.get<any>(`/stories/${encodeURIComponent(storyId)}/comments`, {
      params,
    });
    const data = res?.data || res || {};
    const rawList = Array.isArray(data.comments)
      ? data.comments
      : Array.isArray(data)
      ? data
      : [];

    return rawList.map((c: any) => normalizeComment(c, storyId));
  } catch (error) {
    console.warn(`[CommentService] Failed to fetch comments for story ${storyId}:`, error);
    return [];
  }
}

/**
 * POST /api/v1/stories/:storyId/comments (Protected)
 * Posts story or chapter comments, or replies to a parentCommentId.
 */
export async function postStoryComment(
  storyId: string,
  payload: CommentPayload
): Promise<StoryComment | null> {
  const trimmedContent = payload.content?.trim() || "";
  if (!storyId || !trimmedContent) return null;

  const cleanPayload: CommentPayload = { ...payload, content: trimmedContent };
  const dedupKey = buildCommentDedupKey(storyId, cleanPayload);
  const now = Date.now();

  for (const [key, entry] of recentCommentPosts.entries()) {
    if (now - entry.timestamp >= DUPLICATE_COMMENT_COOLDOWN_MS) {
      recentCommentPosts.delete(key);
    }
  }

  if (inFlightCommentPosts.has(dedupKey)) {
    throw new Error("Your comment is already being posted. Please wait a moment.");
  }

  const recentEntry = recentCommentPosts.get(dedupKey);
  if (recentEntry && now - recentEntry.timestamp < DUPLICATE_COMMENT_COOLDOWN_MS) {
    throw new Error(
      "You already posted this comment a moment ago. Please wait a minute before posting it again."
    );
  }

  const postPromise = (async () => {
    try {
      const res = await apiClient.post<any>(
        `/stories/${encodeURIComponent(storyId)}/comments`,
        cleanPayload
      );
      const data = res?.data?.comment || res?.data || res;
      const normalized = normalizeComment(data, storyId);
      recentCommentPosts.set(dedupKey, {
        timestamp: Date.now(),
        commentId: normalized.id,
      });
      return normalized;
    } catch (error) {
      console.error(`[CommentService] Failed to post comment on story ${storyId}:`, error);
      throw error;
    } finally {
      inFlightCommentPosts.delete(dedupKey);
    }
  })();

  inFlightCommentPosts.set(dedupKey, postPromise);
  return postPromise;
}

/**
 * POST /api/v1/stories/comments/:commentId/like (Protected)
 * Toggles like/unlike and notifies comment author.
 */
export async function toggleCommentLike(
  commentId: string
): Promise<{ isLiked: boolean; likesCount: number }> {
  if (!commentId) return { isLiked: false, likesCount: 0 };
  const res = await apiClient.post<any>(
    `/stories/comments/${encodeURIComponent(commentId)}/like`,
    {}
  );
  const data = res?.data || res || {};
  return {
    isLiked: Boolean(data.isLiked),
    likesCount: Number(data.likesCount ?? 0),
  };
}

/**
 * DELETE /api/v1/stories/comments/:commentId (Protected)
 * Removes comment and any threaded replies.
 */
export async function deleteStoryComment(commentId: string): Promise<boolean> {
  if (!commentId) return false;
  try {
    await apiClient.delete(`/stories/comments/${encodeURIComponent(commentId)}`);
    for (const [key, entry] of recentCommentPosts.entries()) {
      if (entry.commentId === commentId) {
        recentCommentPosts.delete(key);
      }
    }
    return true;
  } catch (error) {
    console.error(`[CommentService] Failed to delete comment ${commentId}:`, error);
    throw error;
  }
}
