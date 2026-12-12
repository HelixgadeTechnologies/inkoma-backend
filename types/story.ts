export type Tradition =
  | 'Ashanti/Akan'
  | 'Yoruba'
  | 'Zulu'
  | 'Nubian'
  | 'Dogon'
  | 'Kikuyu'
  | 'Swahili'
  | 'Khoisan'
  | 'Dominican Republic'
  | 'Pan-African';

export type StoryDifficulty = 'Beginner' | 'Intermediate' | 'Elderly / Complex';
export type StoryStatus = 'draft' | 'ongoing' | 'completed' | 'published';

export interface StoryChoice {
  id: string;
  label: string;
  targetNodeId: string;
  moralWeight?: number;
  consequenceHint?: string;
  requiredItem?: string;
}

export interface StoryNode {
  id: string;
  title: string;
  content: string;
  illustrationUrl?: string;
  audioNarrationUrl?: string;
  choices: StoryChoice[];
  isEnding?: boolean;
  endingType?: 'triumph' | 'folly' | 'lesson' | 'mystery';
  moralLesson?: string;
}

export interface StoryChapter {
  id: string;
  storyId?: string;
  number: number;
  chapterNumber?: number;
  title: string;
  summary?: string;
  synopsis?: string;
  content?: string;
  rootNodeId?: string;
  nodes?: Record<string, StoryNode>;
  readTimeMinutes?: number;
  estimatedReadTime?: number;
  status?: 'draft' | 'published';
  likesCount: number;
  commentsCount?: number;
  readsCount?: number;
  isInteractive?: boolean;
  hasAudioNarration?: boolean;
  audioNarrationUrl?: string;
  publishedAt?: string;
  updatedAt?: string;
}

export interface Story {
  id: string;
  slug?: string;
  aliases?: string[]; // extra URL identifiers (e.g. short IDs from a CMS)
  title: string;
  subtitle?: string;
  synopsis: string;
  coverImage: string;
  tradition: Tradition;
  mainGenre: string;
  subGenres: string[];
  triggerWarnings?: string[];
  targetAudience?: string;
  storyLanguage?: string;
  ageRating?: string;
  tags: string[];
  difficulty: StoryDifficulty;
  status: StoryStatus;
  
  // Author
  authorId: string;
  authorUsername?: string;
  authorName: string;
  authorPenName?: string;
  authorAvatar?: string;
  authorBio?: string;
  
  // Metrics & Chapters
  createdAt?: string;
  publishedAt: string;
  updatedAt: string;
  estimatedReadTime: number; // in minutes
  totalChapters: number;
  chaptersCount?: number;
  chapters?: StoryChapter[];
  totalBranches?: number;
  rootNodeId?: string;
  content?: string;
  
  // Engagement
  readsCount: number;
  likesCount: number;
  bookmarksCount: number;
  favoritesCount?: number;
  commentsCount: number;
  
  // Flags
  isFeatured?: boolean;
  isRecentlyUpdated?: boolean;
  isNewRelease?: boolean;
  isInteractive: boolean;
  hasAudioNarration: boolean;

  // Editorial & activity tracking (stories)
  featuredAt?: string;
  featuredBy?: string;
  lastActivityAt?: string;

  // Story stats aggregation (story_stats)
  views?: number;
  reads?: number;
  likes?: number;
  bookmarks?: number;
  comments?: number;
  ratingAvg?: number;
  ratingCount?: number;
  trendingScore?: number;
  recommendationScore?: number;
}

export interface StoryStats {
  _id?: string;
  storyId: string;
  views: number;
  reads: number;
  likes: number;
  bookmarks: number;
  comments: number;
  ratingAvg: number;
  ratingCount: number;
  trendingScore: number;
  recommendationScore: number;
}

export interface StoryFilterOptions {
  searchQuery?: string;
  searchScope?: 'all' | 'title' | 'author' | 'genre';
  titleSearch?: string;
  authorSearch?: string;
  genreSearch?: string;
  genre?: string;
  subGenre?: string;
  tradition?: Tradition | 'all';
  status?: StoryStatus | 'all';
  interactiveOnly?: boolean;
  audioOnly?: boolean;
  sortBy?: 'trending' | 'newest' | 'most_read' | 'most_liked' | 'readTime';
}
