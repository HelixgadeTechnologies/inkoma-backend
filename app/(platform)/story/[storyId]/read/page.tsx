"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useStory, useStoryStore } from "@/hooks/useStory";
import { useLibrary } from "@/hooks/useLibrary";
import { useAuth } from "@/hooks/useAuth";
import { isStoryAuthor } from "@/src/services/storyService";
import { StoryChapter } from "@/types";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Layers,
  X,
  Heart,
  Share2,
  Bookmark,
  MessageSquare,
  Sparkles,
  Quote,
  Check,
  Maximize2,
  Minimize2,
  Send,
  CornerDownRight,
  ThumbsUp,
  Pencil,
  Loader2,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AudioPlayer } from "@/components/features/reader/audio-player";
import { TypographyCustomizer } from "@/components/features/reader/typography-customizer";
import { ChapterNavigator } from "@/components/features/reader/chapter-navigator";
import { AuthGuard } from "@/components/shared/auth-guard";
import {
  getStoryComments,
  postStoryComment,
  toggleCommentLike,
  deleteStoryComment,
  isCommentAuthor,
} from "@/src/services/commentService";

interface CommentReply {
  id: string;
  authorId?: string;
  authorUsername?: string;
  author: string;
  avatar: string;
  text: string;
  likes: number;
  hasLiked?: boolean;
  createdAt: string;
}

interface CommentItem {
  id: string;
  authorId?: string;
  authorUsername?: string;
  author: string;
  avatar: string;
  text: string;
  likes: number;
  hasLiked?: boolean;
  createdAt: string;
  replies?: CommentReply[];
}

export default function ChapterReaderPage() {
  const params = useParams();
  const router = useRouter();
  const storyId = params?.storyId as string;
  const { currentStory, loading } = useStory(storyId);
  const { isBookmarked, toggleBookmark, addSavedQuote, updateReadingProgress } = useLibrary();
  const { fontSize, readingTheme } = useStoryStore();

  // Active Chapter State
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0);
  const [hasAppliedInitialChapter, setHasAppliedInitialChapter] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  // Focus Read Mode State (default to Focus Mode when opening the reader)
  const [isFocusReadMode, setIsFocusReadMode] = useState(true);

  const { user, profile } = useAuth();
  const isAuthorViewing = isStoryAuthor(currentStory, user, profile);

  // Chapter Engagement State
  const [chapterLiked, setChapterLiked] = useState(false);
  const [chapterLikesCount, setChapterLikesCount] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [isChaptersOpen, setIsChaptersOpen] = useState(false);
  const [showShareToast, setShowShareToast] = useState(false);
  const [selectedText, setSelectedText] = useState("");
  const [quoteSavedToast, setQuoteSavedToast] = useState(false);

  // Comments state
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const chapters: StoryChapter[] = useMemo(
    () => currentStory?.chapters || [],
    [currentStory?.chapters]
  );

  const currentChapter = useMemo(
    () =>
      chapters[currentChapterIndex] || {
        id: "chap-1",
        number: 1,
        title: currentStory?.title ? `Chapter 1` : "Chapter 1",
        summary: currentStory?.synopsis || "",
        readTimeMinutes: currentStory?.estimatedReadTime || 5,
        status: "published" as const,
        likesCount: currentStory?.likesCount || 0,
        content:
          currentStory?.synopsis ||
          "No chapter content has been published yet for this story.",
        updatedAt: currentStory?.updatedAt || "",
      },
    [
      chapters,
      currentChapterIndex,
      currentStory?.title,
      currentStory?.synopsis,
      currentStory?.estimatedReadTime,
      currentStory?.likesCount,
      currentStory?.updatedAt,
    ]
  );

  // Apply ?chapter= query parameter on initial load when chapters arrive
  useEffect(() => {
    if (hasAppliedInitialChapter || chapters.length === 0 || typeof window === "undefined") {
      return;
    }
    const chapterParam = Number(new URLSearchParams(window.location.search).get("chapter") || "0");
    if (chapterParam > 0) {
      const idx = chapters.findIndex((c) => c.number === chapterParam);
      if (idx >= 0) {
        setCurrentChapterIndex(idx);
      }
    }
    setHasAppliedInitialChapter(true);
  }, [chapters, hasAppliedInitialChapter]);

  // Keyboard shortcut listener (Escape exits Focus Mode)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFocusReadMode) {
        setIsFocusReadMode(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFocusReadMode]);

  // Track scroll progress
  useEffect(() => {
    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        const currentProgress = Math.min(100, Math.round((window.scrollY / totalHeight) * 100));
        setScrollProgress(currentProgress);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Update Reading Progress in Library (skip for creator previewing own work)
  useEffect(() => {
    if (currentStory && !isAuthorViewing) {
      updateReadingProgress({
        storyId: currentStory.id,
        storyTitle: currentStory.title,
        coverImage: currentStory.coverImage,
        authorPenName: currentStory.authorPenName || currentStory.authorName,
        lastChapterId: currentChapter.id,
        lastChapterNumber: currentChapter.number,
        lastChapterTitle: currentChapter.title,
        progressPercentage: Math.max(25, scrollProgress),
        lastReadAt: "Just now",
      });
    }
  }, [currentStory, isAuthorViewing, currentChapter, scrollProgress, updateReadingProgress]);

  // Handle Text Selection for Quote Highlighting
  useEffect(() => {
    const handleMouseUp = () => {
      const selection = window.getSelection()?.toString().trim();
      if (selection && selection.length > 15) {
        setSelectedText(selection);
      } else {
        setSelectedText("");
      }
    };
    document.addEventListener("mouseup", handleMouseUp);
    return () => document.removeEventListener("mouseup", handleMouseUp);
  }, []);

  const handleSaveSelectedQuote = () => {
    if (!selectedText || !currentStory) return;
    addSavedQuote({
      storyId: currentStory.id,
      storyTitle: currentStory.title,
      chapterNumber: currentChapter.number,
      chapterTitle: currentChapter.title,
      authorPenName: currentStory.authorPenName || currentStory.authorName,
      quoteText: selectedText,
    });
    setSelectedText("");
    setQuoteSavedToast(true);
    setTimeout(() => setQuoteSavedToast(false), 3000);
  };

  const handleChapterSelect = (chapterNum: number) => {
    const targetIdx = chapters.findIndex((c) => c.number === chapterNum);
    if (targetIdx !== -1) {
      setCurrentChapterIndex(targetIdx);
      setReplyingTo(null);
      setReplyText("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${currentStory?.title} - Chapter ${currentChapter.number}`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      setShowShareToast(true);
      setTimeout(() => setShowShareToast(false), 2500);
    }
  };

  useEffect(() => {
    let isCancelled = false;
    async function loadChapterComments() {
      setLoadingComments(true);
      try {
        const fetched = await getStoryComments(storyId, { chapterNumber: currentChapter.number });
        if (!isCancelled) {
          setComments(
            fetched.map((c) => ({
              id: c.id,
              authorId: c.authorId,
              authorUsername: c.authorUsername,
              author: c.authorName,
              avatar: c.authorAvatar || "",
              text: c.content,
              likes: c.upvotesCount,
              hasLiked: c.hasUpvoted,
              createdAt: c.createdAt,
              replies: (c.replies || []).map((r) => ({
                id: r.id,
                authorId: r.authorId,
                authorUsername: r.authorUsername,
                author: r.authorName,
                avatar: r.authorAvatar || "",
                text: r.content,
                likes: r.upvotesCount,
                hasLiked: r.hasUpvoted,
                createdAt: r.createdAt,
              })),
            }))
          );
        }
      } catch (err) {
        console.warn("Failed to load chapter comments:", err);
      } finally {
        if (!isCancelled) {
          setLoadingComments(false);
        }
      }
    }
    if (storyId) {
      loadChapterComments();
    }
    return () => {
      isCancelled = true;
    };
  }, [storyId, currentChapter.number]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed || isSubmittingComment) return;

    setCommentError(null);
    setIsSubmittingComment(true);

    try {
      const created = await postStoryComment(storyId, {
        content: trimmed,
        chapterNumber: currentChapter.number,
      });
      if (created) {
        setComments((prev) => [
          {
            id: created.id,
            authorId: created.authorId || user?.id || profile?.id || "",
            authorUsername: created.authorUsername || profile?.username || "",
            author: created.authorName,
            avatar: created.authorAvatar || "",
            text: created.content,
            likes: created.upvotesCount,
            createdAt: "Just now",
            replies: [],
          },
          ...prev,
        ]);
        setNewComment("");
        setShowComments(true);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to post chapter comment.";
      setCommentError(msg);
      setShowComments(true);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleAddReply = async (commentId: string) => {
    const trimmed = replyText.trim();
    if (!trimmed || isSubmittingReply) return;

    setCommentError(null);
    setIsSubmittingReply(true);

    try {
      const created = await postStoryComment(storyId, {
        content: trimmed,
        chapterNumber: currentChapter.number,
        parentCommentId: commentId,
      });
      if (created) {
        setComments((prev) =>
          prev.map((c) => {
            if (c.id === commentId) {
              return {
                ...c,
                replies: [
                  ...(c.replies || []),
                  {
                    id: created.id,
                    authorId: created.authorId || user?.id || profile?.id || "",
                    authorUsername: created.authorUsername || profile?.username || "",
                    author: created.authorName,
                    avatar: created.authorAvatar || "",
                    text: created.content,
                    likes: created.upvotesCount,
                    createdAt: "Just now",
                  },
                ],
              };
            }
            return c;
          })
        );
        setReplyingTo(null);
        setReplyText("");
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to post comment reply.";
      setCommentError(msg);
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleDeleteChapterComment = async (commentId: string, parentId?: string) => {
    if (!commentId || deletingCommentId) return;

    const previousComments = comments;
    setCommentError(null);
    setDeletingCommentId(commentId);

    if (parentId) {
      setComments((prev) =>
        prev.map((c) =>
          c.id === parentId && c.replies
            ? { ...c, replies: c.replies.filter((r) => r.id !== commentId) }
            : c
        )
      );
    } else {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }

    try {
      await deleteStoryComment(commentId);
    } catch (err) {
      setComments(previousComments);
      const msg =
        err instanceof Error ? err.message : "Failed to delete comment. Please try again.";
      setCommentError(msg);
    } finally {
      setDeletingCommentId(null);
    }
  };

  const handleLikeComment = async (commentId: string, isReply = false, parentId?: string) => {
    // Optimistic toggle
    if (isReply && parentId) {
      setComments((prev) =>
        prev.map((c) => {
          if (c.id === parentId && c.replies) {
            return {
              ...c,
              replies: c.replies.map((r) =>
                r.id === commentId
                  ? {
                      ...r,
                      likes: r.hasLiked ? Math.max(0, r.likes - 1) : r.likes + 1,
                      hasLiked: !r.hasLiked,
                    }
                  : r
              ),
            };
          }
          return c;
        })
      );
    } else {
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? {
                ...c,
                likes: c.hasLiked ? Math.max(0, c.likes - 1) : c.likes + 1,
                hasLiked: !c.hasLiked,
              }
            : c
        )
      );
    }

    try {
      const res = await toggleCommentLike(commentId);
      if (res && typeof res.likesCount === "number") {
        if (isReply && parentId) {
          setComments((prev) =>
            prev.map((c) => {
              if (c.id === parentId && c.replies) {
                return {
                  ...c,
                  replies: c.replies.map((r) =>
                    r.id === commentId ? { ...r, likes: res.likesCount, hasLiked: res.isLiked } : r
                  ),
                };
              }
              return c;
            })
          );
        } else {
          setComments((prev) =>
            prev.map((c) =>
              c.id === commentId ? { ...c, likes: res.likesCount, hasLiked: res.isLiked } : c
            )
          );
        }
      }
    } catch (err) {
      console.warn("Failed to toggle comment like:", err);
    }
  };

  if (loading && !currentStory) {
    return (
      <div className="flex flex-col items-center justify-center py-24 bg-white rounded-3xl border border-stone-200 p-8 space-y-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#D4AF37]" />
        <p className="text-sm text-stone-500 font-medium">Opening chapter manuscript...</p>
      </div>
    );
  }

  if (!currentStory) {
    return (
      <div className="text-center py-20 bg-white rounded-3xl border border-stone-200 p-8 space-y-4">
        <h2 className="text-2xl font-bold text-stone-900 font-serif">Story Not Found</h2>
        <Link href="/explore">
          <Button className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold">
            Return to Explore
          </Button>
        </Link>
      </div>
    );
  }

  const bookmarked = isBookmarked(currentStory.id);

  // Dynamic Theme Class Mappings
  const themePageBg =
    readingTheme === "night"
      ? "bg-[#121110] text-[#E6E1D5]"
      : readingTheme === "sandstone"
      ? "bg-[#F4ECD8] text-[#3D2612]"
      : "bg-[#FAF6EE] text-stone-900";

  const themeCardBg =
    readingTheme === "night"
      ? "bg-[#1A1817] text-[#E6E1D5] border-[#2D2A26] shadow-2xl"
      : readingTheme === "sandstone"
      ? "bg-[#FDFBF7] text-[#3D2612] border-[#E2D2B8] shadow-sm"
      : "bg-white text-stone-900 border-[#E8DFD1] shadow-sm";

  const fontSizeClass =
    fontSize === "sm"
      ? "text-sm sm:text-base leading-relaxed"
      : fontSize === "lg"
      ? "text-lg sm:text-xl leading-relaxed sm:leading-loose"
      : fontSize === "xl"
      ? "text-xl sm:text-2xl leading-relaxed sm:leading-loose"
      : "text-base sm:text-lg leading-relaxed sm:leading-loose";

  return (
    <AuthGuard featureName="Interactive Folklore Reader" redirectTo="/signup">
      <div
        className={`min-h-screen ${themePageBg} pb-28 relative transition-colors duration-300 ${
          isFocusReadMode ? "px-1 sm:px-2" : "px-2 sm:px-4"
        }`}
      >
      {/* Top Floating Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-stone-300/30">
        <div
          className="h-full bg-[#D4AF37] transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Reader Top Navigation Bar */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b py-2.5 px-2 sm:px-4 transition-colors duration-300 ${
          readingTheme === "night"
            ? "bg-[#121110]/90 border-[#2D2A26]"
            : readingTheme === "sandstone"
            ? "bg-[#F4ECD8]/90 border-[#E2D2B8]"
            : "bg-[#FAF6EE]/90 border-stone-200/80"
        }`}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/story/${currentStory.id}`}
              className={`p-2 rounded-xl transition-colors ${
                readingTheme === "night" ? "hover:bg-stone-800 text-stone-300" : "hover:bg-stone-200/60 text-stone-700"
              }`}
              aria-label="Back to story details"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-sm font-bold truncate font-serif">
                {currentStory.title}
              </h1>
              <p className="text-[10px] sm:text-xs text-[#D4AF37] font-semibold truncate">
                Chapter {currentChapter.number}: {currentChapter.title}
              </p>
            </div>
          </div>

          {/* Reader Tools & Customizers */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAuthorViewing && (
              <>
                <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#9A7200] text-[10px] font-bold uppercase tracking-wider">
                  Creator View
                </span>
                <Link
                  href={`/studio/new/write?storyId=${encodeURIComponent(currentStory.id)}&chapterId=${encodeURIComponent(currentChapter.id)}`}
                >
                  <Button
                    size="sm"
                    className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold text-xs rounded-xl gap-1.5"
                    title="Edit this chapter in Studio"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Edit Chapter</span>
                  </Button>
                </Link>
              </>
            )}

            {/* Focus Read Mode Toggle */}
            <Button
              size="sm"
              onClick={() => setIsFocusReadMode(!isFocusReadMode)}
              className={`gap-1.5 text-xs font-bold rounded-xl transition-all ${
                isFocusReadMode
                  ? "bg-[#D4AF37] text-stone-950 font-bold shadow-sm"
                  : "bg-white text-stone-800 border border-stone-300 hover:bg-stone-100"
              }`}
              title={isFocusReadMode ? "Exit Focus Mode (Esc)" : "Enter Focus Read Mode"}
            >
              {isFocusReadMode ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Exit Focus</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span className="hidden sm:inline">Focus Read Mode</span>
                </>
              )}
            </Button>

            <TypographyCustomizer />

            <button
              type="button"
              onClick={() => toggleBookmark(currentStory.id)}
              className={`p-2 rounded-xl border text-xs transition-all ${
                bookmarked
                  ? "bg-[#D4AF37]/10 border-[#D4AF37]/20 text-[#D4AF37]"
                  : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
              }`}
              title="Bookmark story"
            >
              <Bookmark className={`w-4 h-4 ${bookmarked ? "fill-[#D4AF37] text-[#D4AF37]" : ""}`} />
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="p-2 rounded-xl bg-white border border-stone-200 text-stone-600 hover:bg-stone-50 transition-colors"
              title="Share chapter"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowComments(!showComments)}
              className={`flex items-center gap-1 p-2 rounded-xl border text-xs transition-all ${
                showComments
                  ? "bg-[#D4AF37]/10 border-[#D4AF37]/20 text-[#D4AF37]"
                  : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
              }`}
              title="Chapter discussion"
            >
              <MessageSquare className="w-4 h-4" />
              <span className="text-[10px] font-bold hidden sm:inline">
                {comments.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Prose & Reader Container */}
      <main
        className={`mx-auto transition-all duration-300 ${
          isFocusReadMode
            ? "w-full max-w-5xl px-0.5 sm:px-2 pt-2 sm:pt-3 space-y-4"
            : "max-w-3xl px-1.5 sm:px-4 pt-4 sm:pt-6 space-y-6"
        }`}
      >
        {/* Oral Audio Player */}
        {currentStory.hasAudioNarration && (
          <AudioPlayer
            title={`${currentStory.title} • Ch. ${currentChapter.number}`}
            textToRead={currentChapter.content || ""}
          />
        )}

        {/* Highlight Quote Floating Action */}
        {selectedText && (
          <div className="sticky top-20 z-30 flex items-center justify-center animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-2 p-2 bg-stone-900 text-white rounded-2xl shadow-xl border border-stone-700">
              <Quote className="w-4 h-4 text-[#D4AF37] ml-1" />
              <span className="text-xs text-stone-300 truncate max-w-[200px] sm:max-w-xs">
                &ldquo;{selectedText}&rdquo;
              </span>
              <Button
                size="sm"
                onClick={handleSaveSelectedQuote}
                className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 text-xs h-7 px-2.5 rounded-xl font-bold"
              >
                Save to Quotes
              </Button>
            </div>
          </div>
        )}

        {/* Reader Prose Card */}
        <article
          className={`transition-all duration-300 ${themeCardBg} ${
            isFocusReadMode
              ? "rounded-xl sm:rounded-2xl px-2.5 py-4 sm:px-5 sm:py-6 space-y-4"
              : "rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-6"
          }`}
        >
          <div className="space-y-2 border-b border-stone-200/50 pb-5">
            <div className="flex items-center justify-between text-xs opacity-75">
              <span className="font-semibold uppercase tracking-wider text-[#D4AF37]">
                Chapter {currentChapter.number} of {chapters.length || 1}
              </span>
              <span>{currentChapter.readTimeMinutes || 5} min estimated read</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-serif">
              {currentChapter.title}
            </h2>
          </div>

          {/* Chapter Content Prose */}
          <div className={`${fontSizeClass} whitespace-pre-line font-serif select-text`}>
            {currentChapter.content}
          </div>
        </article>

        {/* Chapter Bottom Actions & Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-3 sm:p-4 bg-white rounded-2xl border border-stone-200 shadow-xs">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setChapterLiked(!chapterLiked);
                  setChapterLikesCount((prev) => (chapterLiked ? prev - 1 : prev + 1));
                }}
                className={`border-stone-300 rounded-xl text-xs ${
                  chapterLiked ? "bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#D4AF37] font-semibold" : "text-stone-700"
                }`}
              >
                <Heart className={`w-4 h-4 mr-1.5 ${chapterLiked ? "fill-[#D4AF37] text-[#D4AF37]" : ""}`} />
                {chapterLiked ? "Liked Chapter" : "Like Chapter"} ({chapterLikesCount})
              </Button>

              <Button
                variant="outline"
                onClick={handleShare}
                className="border-stone-300 text-stone-700 rounded-xl text-xs"
              >
                <Share2 className="w-3.5 h-3.5 mr-1.5" /> Share
              </Button>
            </div>

            {/* Chapter Navigation Pagination */}
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={currentChapterIndex === 0}
                onClick={() => handleChapterSelect(currentChapter.number - 1)}
                className="border-stone-300 rounded-xl text-xs"
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Previous Chapter
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={currentChapterIndex >= chapters.length - 1}
                onClick={() => handleChapterSelect(currentChapter.number + 1)}
                className="border-stone-300 rounded-xl text-xs bg-[#D4AF37]/10 border-[#D4AF37]/20 text-[#D4AF37] font-semibold"
              >
                Next Chapter <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
      </main>

      {/* Fixed Bottom Chapter Comments Dock (always anchored at bottom of screen on each chapter) */}
      <section
        aria-label={`Chapter ${currentChapter.number} comments`}
        className={`fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md shadow-[0_-8px_30px_rgba(0,0,0,0.08)] transition-colors duration-300 ${
          readingTheme === "night"
            ? "bg-[#161513]/95 border-[#2D2A26] text-[#E6E1D5]"
            : readingTheme === "sandstone"
              ? "bg-[#F4ECD8]/95 border-[#E2D2B8] text-[#3D2612]"
              : "bg-white/95 border-stone-200 text-stone-900"
        }`}
      >
        {/* Expandable Comments Sheet */}
        {showComments && (
          <div className="max-w-5xl mx-auto px-2 sm:px-4 pt-3 pb-2 border-b border-stone-200/60">
            <div className="flex items-center justify-between pb-2.5">
              <h3 className="text-sm sm:text-base font-bold font-serif flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#D4AF37]" />
                Chapter {currentChapter.number} Discussions ({comments.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowComments(false)}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold text-stone-500 hover:text-stone-900 hover:bg-stone-200/50 transition-colors"
                aria-label="Collapse chapter comments"
              >
                <ChevronDown className="w-4 h-4" />
                <span className="hidden sm:inline">Collapse</span>
                <X className="w-3.5 h-3.5 sm:hidden" />
              </button>
            </div>

            {commentError && (
              <div className="mb-2.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center justify-between gap-2">
                <span>{commentError}</span>
                <button
                  type="button"
                  onClick={() => setCommentError(null)}
                  className="text-amber-700 hover:text-amber-950 font-bold"
                  aria-label="Dismiss comment notice"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="max-h-[48vh] overflow-y-auto space-y-3 pr-1 pb-2">
              {loadingComments ? (
                <p className="py-6 text-center text-xs text-stone-500">
                  Loading Chapter {currentChapter.number} comments...
                </p>
              ) : comments.length === 0 ? (
                <p className="py-6 text-center text-xs text-stone-500">
                  No comments on Chapter {currentChapter.number} yet. Share the first reflection below!
                </p>
              ) : (
                comments.map((comment) => (
                  <div
                    key={comment.id}
                    className={`p-3.5 rounded-2xl border space-y-2.5 ${
                      readingTheme === "night"
                        ? "bg-[#1F1D1B] border-[#2D2A26]"
                        : "bg-stone-50/90 border-stone-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center font-bold text-xs text-[#D4AF37] font-serif">
                          {comment.author[0]}
                        </div>
                        <div>
                          <span className="text-xs font-bold block">{comment.author}</span>
                          <span className="text-[10px] text-stone-400">{comment.createdAt}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleLikeComment(comment.id)}
                          className={`flex items-center gap-1 text-xs transition-colors ${
                            comment.hasLiked ? "text-[#D4AF37]" : "text-stone-500 hover:text-[#D4AF37]"
                          }`}
                        >
                          <ThumbsUp className={`w-3.5 h-3.5 ${comment.hasLiked ? "fill-[#D4AF37]" : ""}`} />
                          <span>{comment.likes}</span>
                        </button>
                        {isCommentAuthor(comment, user, profile) && (
                          <button
                            type="button"
                            disabled={deletingCommentId === comment.id}
                            onClick={() => handleDeleteChapterComment(comment.id)}
                            className="p-1 text-stone-400 hover:text-rose-600 disabled:opacity-50 transition-colors"
                            title="Delete your comment"
                            aria-label="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed opacity-90">{comment.text}</p>

                    <div className="flex items-center gap-3 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                        className="text-[11px] font-semibold text-[#D4AF37] hover:underline flex items-center gap-1"
                      >
                        <CornerDownRight className="w-3 h-3" /> Reply
                      </button>
                    </div>

                    {replyingTo === comment.id && (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          placeholder={`Reply to ${comment.author}...`}
                          value={replyText}
                          onChange={(e) => {
                            setReplyText(e.target.value);
                            if (commentError) setCommentError(null);
                          }}
                          className="flex-1 bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                        />
                        <Button
                          size="sm"
                          disabled={isSubmittingReply || !replyText.trim()}
                          onClick={() => handleAddReply(comment.id)}
                          className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold rounded-xl text-xs"
                        >
                          {isSubmittingReply ? "Posting..." : "Post"}
                        </Button>
                      </div>
                    )}

                    {comment.replies && comment.replies.length > 0 && (
                      <div className="pl-4 sm:pl-6 pt-1.5 space-y-2 border-l-2 border-[#D4AF37]/25">
                        {comment.replies.map((reply) => (
                          <div
                            key={reply.id}
                            className={`p-2.5 rounded-xl border space-y-1 ${
                              readingTheme === "night"
                                ? "bg-[#181615] border-[#2D2A26]"
                                : "bg-white border-stone-200"
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold">{reply.author}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-stone-400">{reply.createdAt}</span>
                                <button
                                  type="button"
                                  onClick={() => handleLikeComment(reply.id, true, comment.id)}
                                  className={`flex items-center gap-0.5 text-[11px] transition-colors ${
                                    reply.hasLiked ? "text-[#D4AF37]" : "text-stone-400 hover:text-[#D4AF37]"
                                  }`}
                                >
                                  <ThumbsUp className={`w-3 h-3 ${reply.hasLiked ? "fill-[#D4AF37]" : ""}`} />
                                  <span>{reply.likes}</span>
                                </button>
                                {isCommentAuthor(reply, user, profile) && (
                                  <button
                                    type="button"
                                    disabled={deletingCommentId === reply.id}
                                    onClick={() => handleDeleteChapterComment(reply.id, comment.id)}
                                    className="p-0.5 text-stone-400 hover:text-rose-600 disabled:opacity-50 transition-colors"
                                    title="Delete your reply"
                                    aria-label="Delete reply"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-xs opacity-85">{reply.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Persistent Bottom Bar */}
        <div className="max-w-5xl mx-auto px-2 sm:px-4 py-2.5 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => setIsChaptersOpen(true)}
            className="bg-stone-900 hover:bg-black text-white rounded-xl px-3 h-9 flex items-center gap-1.5 text-xs border border-stone-700 shrink-0"
          >
            <Layers className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden sm:inline">Chapters</span>
            <span>({chapters.length})</span>
          </Button>

          <button
            type="button"
            onClick={() => setShowComments((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border text-xs font-semibold transition-colors shrink-0 ${
              showComments
                ? "bg-[#D4AF37]/15 border-[#D4AF37]/40 text-[#B8860B]"
                : "bg-stone-100/80 border-stone-300 text-stone-800 hover:bg-stone-200/70"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>
              Ch. {currentChapter.number} Comments ({comments.length})
            </span>
            {showComments ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>

          <form onSubmit={handleAddComment} className="flex-1 min-w-[180px] flex items-center gap-1.5">
            <input
              type="text"
              placeholder={`Comment on Chapter ${currentChapter.number}...`}
              value={newComment}
              onChange={(e) => {
                setNewComment(e.target.value);
                if (commentError) setCommentError(null);
              }}
              onFocus={() => setShowComments(true)}
              className="flex-1 h-9 bg-stone-50 border border-stone-300 rounded-xl px-3 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
            />
            <Button
              type="submit"
              size="sm"
              disabled={isSubmittingComment || !newComment.trim()}
              className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold rounded-xl h-9 px-3 shrink-0"
              aria-label="Post chapter comment"
            >
              {isSubmittingComment ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
            </Button>
          </form>
        </div>
      </section>

      {/* Controlled Chapter Navigator Drawer */}
      <ChapterNavigator
        chapters={chapters}
        isOpen={isChaptersOpen}
        onClose={() => setIsChaptersOpen(false)}
        currentChapterNumber={currentChapter.number}
        onSelectChapter={handleChapterSelect}
      />

      {/* Toast Notifications */}
      {quoteSavedToast && (
        <div className="fixed bottom-24 right-4 sm:right-6 z-50 bg-stone-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 text-xs animate-in slide-in-from-bottom-2">
          <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
          <span>Quote saved to your Personal Library!</span>
        </div>
      )}

        {showShareToast && (
          <div className="fixed bottom-24 right-4 sm:right-6 z-50 bg-stone-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 text-xs animate-in slide-in-from-bottom-2">
            <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
            <span>Chapter link copied to clipboard!</span>
          </div>
        )}
      </div>
    </AuthGuard>
  );
}
