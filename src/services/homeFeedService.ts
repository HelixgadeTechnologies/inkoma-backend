import { apiClient } from "@/src/services/api";
import { Story } from "@/types";
import { normalizeStory } from "@/src/services/storyService";
import {
  getTopAuthors,
  getUserPublicProfile,
  TopAuthor,
} from "@/src/services/userService";

export interface HomeFeedData {
  featured: Story[];
  recommended: Story[];
  newReleases: Story[];
  recentlyUpdated: Story[];
  topAuthors: TopAuthor[];
}

function normalizeAuthorRecord(a: any, idx: number): TopAuthor {
  const avatar = a.avatarUrl || a.avatar || a.photoURL || "";
  const totalReads = Number(a.totalReads ?? a.readsCount ?? a.writingStats?.totalReads ?? 0);
  const storiesCount = Number(a.storiesCount ?? a.writingStats?.storiesPublished ?? 0);
  const name = a.penName || a.displayName || a.name || a.username || "Storyteller";

  return {
    id: String(a._id || a.id || `author-${idx}`),
    rank: idx + 1,
    name,
    username: a.username || "",
    penName: a.penName || a.displayName || a.name || "",
    avatarUrl: avatar,
    avatar,
    followersCount: Number(a.followersCount ?? 0),
    readsCount: totalReads,
    totalReads,
    reads: `${totalReads} Reads`,
    storiesCount,
    bio: a.bio || "",
    traditionSpecialty: a.traditionSpecialty || "",
    isFollowing: Boolean(a.isFollowing),
  };
}

/**
 * 1. Home / Landing Page Feed (GET /api/v1/stories/feed/home) — Public
 * Returns curated payload in a single network request and enriches authors
 * with their live database profile stats from GET /api/v1/users/profile/:username.
 */
export async function getHomeFeed(): Promise<HomeFeedData> {
  try {
    const res = await apiClient.get<any>("/stories/feed/home");
    const data = res?.data || res || {};

    const normalizeList = (list: any): Story[] => {
      if (!Array.isArray(list)) return [];
      return list.map(normalizeStory);
    };

    const rawAuthors = Array.isArray(data.topAuthors) ? data.topAuthors : [];
    let topAuthors: TopAuthor[] = rawAuthors.map(normalizeAuthorRecord);

    if (topAuthors.length === 0) {
      topAuthors = await getTopAuthors();
    }

    // Enrich each author with full database profile details (storiesPublished, followersCount, bio, avatarUrl)
    if (topAuthors.length > 0) {
      const enrichedResults = await Promise.allSettled(
        topAuthors.map(async (author) => {
          if (!author.username) return author;
          const publicData = await getUserPublicProfile(author.username);
          if (!publicData?.profile) return author;

          const p = publicData.profile;
          const resolvedAvatar = p.avatarUrl || author.avatarUrl || "";
          const resolvedStoriesCount =
            p.writingStats?.storiesPublished ?? author.storiesCount ?? 0;
          const resolvedReads = p.writingStats?.totalReads ?? author.totalReads ?? 0;

          return {
            ...author,
            id: p.id || author.id,
            name: p.penName || p.displayName || author.name,
            username: p.username || author.username,
            penName: p.penName || author.penName,
            avatarUrl: resolvedAvatar,
            avatar: resolvedAvatar,
            followersCount: p.followersCount ?? author.followersCount ?? 0,
            storiesCount: resolvedStoriesCount,
            totalReads: resolvedReads,
            readsCount: resolvedReads,
            reads: `${resolvedReads} Reads`,
            bio: p.bio || author.bio || "",
            traditionSpecialty: p.traditionSpecialty || author.traditionSpecialty || "",
            isFollowing: publicData.isFollowing,
          };
        })
      );

      topAuthors = enrichedResults.map((result, idx) =>
        result.status === "fulfilled" ? result.value : topAuthors[idx]
      );
    }

    return {
      featured: normalizeList(data.featured),
      recommended: normalizeList(data.recommended),
      newReleases: normalizeList(data.newReleases),
      recentlyUpdated: normalizeList(data.recentlyUpdated),
      topAuthors,
    };
  } catch (error) {
    console.warn("[HomeFeedService] Failed to fetch home feed:", error);
    return {
      featured: [],
      recommended: [],
      newReleases: [],
      recentlyUpdated: [],
      topAuthors: [],
    };
  }
}

/**
 * 2. Section endpoints (GET /api/v1/sections/*) — Public / Public+optionalAuth
 * Individual home page sections, served from curated queries.
 */

export async function getFeaturedStories(): Promise<Story[]> {
  try {
    const res = await apiClient.get<any>("/sections/featured");
    const data = res?.data || res || {};
    const list = data?.stories || data?.featured || data || [];
    if (!Array.isArray(list)) return [];
    return list.map(normalizeStory);
  } catch (error) {
    console.warn("[HomeFeedService] Failed to fetch featured stories:", error);
    return [];
  }
}

export async function getRecommendedStories(): Promise<Story[]> {
  try {
    const res = await apiClient.get<any>("/sections/recommended");
    const data = res?.data || res || {};
    const list = data?.stories || data?.recommended || data || [];
    if (!Array.isArray(list)) return [];
    return list.map(normalizeStory);
  } catch (error) {
    console.warn("[HomeFeedService] Failed to fetch recommended stories:", error);
    return [];
  }
}

export async function getNewReleases(): Promise<Story[]> {
  try {
    const res = await apiClient.get<any>("/sections/new-releases");
    const data = res?.data || res || {};
    const list = data?.stories || data?.newReleases || data || [];
    if (!Array.isArray(list)) return [];
    return list.map(normalizeStory);
  } catch (error) {
    console.warn("[HomeFeedService] Failed to fetch new releases:", error);
    return [];
  }
}

export async function getRecentlyUpdated(): Promise<Story[]> {
  try {
    const res = await apiClient.get<any>("/sections/recently-updated");
    const data = res?.data || res || {};
    const list = data?.stories || data?.recentlyUpdated || data || [];
    if (!Array.isArray(list)) return [];
    return list.map(normalizeStory);
  } catch (error) {
    console.warn("[HomeFeedService] Failed to fetch recently updated stories:", error);
    return [];
  }
}
