"use client";

import { useState, useEffect } from "react";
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
  Heart,
  Share2,
  Bookmark,
  MessageSquare,
  Sparkles,
  Quote,
  Check,
  Maximize2,
  Minimize2,
  BookOpenCheck,
  Send,
  CornerDownRight,
  ThumbsUp,
  Pencil,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AudioPlayer } from "@/components/features/reader/audio-player";
import { TypographyCustomizer } from "@/components/features/reader/typography-customizer";
import { ChapterNavigator } from "@/components/features/reader/chapter-navigator";
import { AuthGuard } from "@/components/shared/auth-guard";
import { getStoryComments, postStoryComment, toggleCommentLike } from "@/src/services/commentService";

interface CommentReply {
  id: string;
  author: string;
  avatar: string;
  text: string;
  likes: number;
  hasLiked?: boolean;
  createdAt: string;
}

interface CommentItem {
  id: string;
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
  const [scrollProgress, setScrollProgress] = useState(0);

  // Focus Read Mode State
  const [isFocusReadMode, setIsFocusReadMode] = useState(false);

  const { user, profile } = useAuth();
  const isAuthorViewing = isStoryAuthor(currentStory, user, profile);

  // Chapter Engagement State
  const [chapterLiked, setChapterLiked] = useState(false);
  const [chapterLikesCount, setChapterLikesCount] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [showShareToast, setShowShareToast] = useState(false);
  const [selectedText, setSelectedText] = useState("");
  const [quoteSavedToast, setQuoteSavedToast] = useState(false);

  // Comments state
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const chapters: StoryChapter[] = currentStory?.chapters || [];
  const currentChapter = chapters[currentChapterIndex] || {
    id: "chap-1",
    number: 1,
    title: currentStory?.title ? `Chapter 1` : "Chapter 1",
    summary: currentStory?.synopsis || "",
    readTimeMinutes: currentStory?.estimatedReadTime || 5,
    status: "published" as const,
    likesCount: currentStory?.likesCount || 0,
    content: currentStory?.synopsis || "No chapter content has been published yet for this story.",
    updatedAt: currentStory?.updatedAt || new Date().toISOString(),
  };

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
      try {
        const fetched = await getStoryComments(storyId, { chapterNumber: currentChapter.number });
        if (!isCancelled) {
          setComments(
            fetched.map((c) => ({
              id: c.id,
              author: c.authorName,
              avatar: c.authorAvatar || "",
              text: c.content,
              likes: c.upvotesCount,
              hasLiked: c.hasUpvoted,
              createdAt: c.createdAt,
              replies: (c.replies || []).map((r) => ({
                id: r.id,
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
    if (!newComment.trim()) return;

    try {
      const created = await postStoryComment(storyId, {
        content: newComment.trim(),
        chapterNumber: currentChapter.number,
      });
      if (created) {
        setComments((prev) => [
          {
            id: created.id,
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
      }
    } catch (err) {
      console.error("Failed to post chapter comment:", err);
    }
  };

  const handleAddReply = async (commentId: string) => {
    if (!replyText.trim()) return;

    try {
      const created = await postStoryComment(storyId, {
        content: replyText.trim(),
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
      console.error("Failed to post comment reply:", err);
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
      <div className={`min-h-screen ${themePageBg} pb-24 relative transition-colors duration-300 px-3 sm:px-6 lg:px-8`}>
      {/* Top Floating Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-stone-300/30">
        <div
          className="h-full bg-[#D4AF37] transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Reader Top Navigation Bar */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b py-3 px-4 sm:px-8 transition-colors duration-300 ${
          readingTheme === "night"
            ? "bg-[#121110]/90 border-[#2D2A26]"
            : readingTheme === "sandstone"
            ? "bg-[#F4ECD8]/90 border-[#E2D2B8]"
            : "bg-[#FAF6EE]/90 border-stone-200/80"
        }`}
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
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
      <main className={`mx-auto px-2 sm:px-6 pt-6 sm:pt-10 space-y-8 transition-all duration-300 ${
        isFocusReadMode ? "max-w-4xl" : "max-w-3xl"
      }`}>
        {/* Focus Mode Active Banner */}
        {isFocusReadMode && (
          <div className="flex items-center justify-between p-3.5 bg-[#D4AF37] text-stone-950 font-bold rounded-2xl shadow-md text-xs">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-stone-950" />
              <span className="font-semibold">Distraction-Free Focus Read Mode Active</span>
            </div>
            <button
              type="button"
              onClick={() => setIsFocusReadMode(false)}
              className="px-3 py-1 rounded-xl bg-stone-950/20 hover:bg-stone-950/30 text-stone-950 font-bold text-[11px] transition-colors"
            >
              Press ESC or Exit Focus
            </button>
          </div>
        )}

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
        <article className={`rounded-3xl p-6 sm:p-12 space-y-6 transition-all duration-300 ${themeCardBg}`}>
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
        {!isFocusReadMode && (
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-white rounded-2xl border border-stone-200 shadow-xs">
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
        )}

        {/* Chapter Comments Section Drawer */}
        {showComments && !isFocusReadMode && (
          <section className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6 animate-in fade-in slide-in-from-top-3 duration-200">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-lg font-bold text-stone-900 font-serif flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#D4AF37]" />
                Chapter Discussions ({comments.length})
              </h3>
              <span className="text-xs text-stone-400">Share your reflections on this tale</span>
            </div>

            {/* Comment Input Box */}
            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                placeholder="Write a reflection or question on this chapter..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="flex-1 bg-stone-50 border border-stone-300 rounded-2xl px-4 py-3 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
              />
              <Button
                type="submit"
                disabled={!newComment.trim()}
                className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold rounded-2xl px-4"
              >
                <Send className="w-4 h-4" />
              </Button>
            </form>

            {/* Comments List with Nested Replies */}
            <div className="space-y-4 pt-2">
              {comments.map((comment) => (
                <div key={comment.id} className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center font-bold text-xs text-[#D4AF37] font-serif">
                        {comment.author[0]}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-stone-900 block">{comment.author}</span>
                        <span className="text-[10px] text-stone-400">{comment.createdAt}</span>
                      </div>
                    </div>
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
                  </div>

                  <p className="text-xs text-stone-700 leading-relaxed">{comment.text}</p>

                  {/* Reply Button */}
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
                      className="text-[11px] font-semibold text-[#D4AF37] hover:underline flex items-center gap-1"
                    >
                      <CornerDownRight className="w-3 h-3" /> Reply
                    </button>
                  </div>

                  {/* Reply Form */}
                  {replyingTo === comment.id && (
                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        placeholder={`Reply to ${comment.author}...`}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="flex-1 bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
                      />
                      <Button
                        size="sm"
                        onClick={() => handleAddReply(comment.id)}
                        className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold rounded-xl text-xs"
                      >
                        Post
                      </Button>
                    </div>
                  )}

                  {/* Nested Replies */}
                  {comment.replies && comment.replies.length > 0 && (
                    <div className="pl-6 pt-2 space-y-2 border-l-2 border-[#D4AF37]/20">
                      {comment.replies.map((reply) => (
                        <div key={reply.id} className="p-2.5 bg-white rounded-xl border border-stone-200 space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-stone-900">{reply.author}</span>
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
                            </div>
                          </div>
                          <p className="text-xs text-stone-600">{reply.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Floating Chapter Navigator Drawer */}
      <ChapterNavigator
        chapters={chapters}
        currentChapterNumber={currentChapter.number}
        onSelectChapter={handleChapterSelect}
      />

      {/* Toast Notifications */}
      {quoteSavedToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-stone-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 text-xs animate-in slide-in-from-bottom-2">
          <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
          <span>Quote saved to your Personal Library!</span>
        </div>
      )}

        {showShareToast && (
          <div className="fixed bottom-6 right-6 z-50 bg-stone-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 text-xs animate-in slide-in-from-bottom-2">
            <Check className="w-4 h-4 text-emerald-400 stroke-[3]" />
            <span>Chapter link copied to clipboard!</span>
          </div>
        )}
      </div>
    </AuthGuard>
  );
}
