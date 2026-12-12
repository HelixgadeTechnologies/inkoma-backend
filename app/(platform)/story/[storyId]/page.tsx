"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useStory } from "@/hooks/useStory";
import { useLibrary } from "@/hooks/useLibrary";
import { isStoryAuthor } from "@/src/services/storyService";
import { SupportAuthorDialog } from "@/components/features/story-details/support-author-dialog";
import { StoryCommentsSection } from "@/components/features/story-details/story-comments-section";
import {
  Heart,
  Bookmark,
  Share2,
  Clock,
  Eye,
  MessageSquare,
  Sparkles,
  ArrowRight,
  Play,
  UserCheck,
  UserPlus,
  Check,
  Lock,
  Pencil,
  PenLine,
  LayoutDashboard,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { StoryReadingAuthDialog } from "@/components/features/story-details/story-reading-auth-dialog";

export default function StoryDetailsPage() {
  const params = useParams();
  const storyId = params?.storyId as string;
  const { currentStory, loading } = useStory(storyId);
  const { isBookmarked, toggleBookmark, isFavorited, toggleFavorite } = useLibrary();

  const { isAuthenticated, user, profile } = useAuth();
  const [isLiked, setIsLiked] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [selectedChapterNumber, setSelectedChapterNumber] = useState(1);
  const [isCopied, setIsCopied] = useState(false);
  const [viewAsReader, setViewAsReader] = useState(false);

  const handleReadClick = (e: React.MouseEvent, chapterNum: number = 1) => {
    if (!isAuthenticated) {
      e.preventDefault();
      setSelectedChapterNumber(chapterNum);
      setShowAuthModal(true);
    }
  };

  if (loading && !currentStory) {
    return (
      <div className="flex flex-col items-center justify-center py-24 bg-white rounded-3xl border border-stone-200 p-8 space-y-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#D4AF37]" />
        <p className="text-sm text-stone-500 font-medium">Loading story manuscript...</p>
      </div>
    );
  }

  if (!currentStory) {
    return (
      <div className="text-center py-20 bg-white rounded-3xl border border-stone-200 p-8 space-y-4">
        <h2 className="text-2xl font-bold text-stone-900 font-serif">Story Not Found</h2>
        <p className="text-stone-500 text-sm">
          The requested folklore manuscript could not be found in our digital archives.
        </p>
        <Link href="/explore">
          <Button className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold">
            Return to Explore
          </Button>
        </Link>
      </div>
    );
  }

  const isAuthorViewing = isStoryAuthor(currentStory, user, profile);
  const showCreatorView = isAuthorViewing && !viewAsReader;
  const authorProfileSlug =
    currentStory.authorUsername ||
    currentStory.authorId ||
    currentStory.authorName?.toLowerCase().replace(/\s+/g, "_") ||
    "storyteller";
  const displayedLikesCount = (currentStory.likesCount || 0) + (isLiked ? 1 : 0);

  const bookmarked = isBookmarked(currentStory.id);
  const favorited = isFavorited(currentStory.id);

  const handleLikeToggle = () => {
    setIsLiked((prev) => !prev);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: currentStory.title,
        text: currentStory.synopsis,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    }
  };

  const chapters = currentStory.chapters || [
    {
      id: "chap-1",
      number: 1,
      title: "Chapter 1: The First Crossing",
      summary: currentStory.synopsis,
      readTimeMinutes: currentStory.estimatedReadTime,
      status: "published" as const,
      likesCount: currentStory.likesCount,
      commentsCount: currentStory.commentsCount,
      updatedAt: currentStory.updatedAt,
      rootNodeId: "node-1",
      nodes: {},
    },
  ];

  const firstChapterId = chapters[0]?.id;
  const manageChaptersHref = firstChapterId
    ? `/studio/new/write?storyId=${encodeURIComponent(currentStory.id)}&chapterId=${encodeURIComponent(firstChapterId)}`
    : `/studio/new/write?storyId=${encodeURIComponent(currentStory.id)}`;
  const editStoryHref = `/studio/new?storyId=${encodeURIComponent(currentStory.id)}`;

  return (
    <div className="space-y-8 pb-16">
      {/* Creator View Control Bar */}
      {isAuthorViewing && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4AF37]/40 bg-[#FAF6EA] px-5 py-3.5 shadow-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge className="bg-[#D4AF37] text-stone-950 font-bold text-[11px] uppercase tracking-wider px-2.5 py-0.5">
              Creator View
            </Badge>
            <Badge
              variant="outline"
              className={`text-[11px] font-bold uppercase ${
                currentStory.status === "completed"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : currentStory.status === "draft"
                    ? "bg-stone-100 text-stone-700 border-stone-300"
                    : "bg-amber-50 text-amber-800 border-amber-200"
              }`}
            >
              {currentStory.status}
            </Badge>
            <span className="text-xs text-stone-600 font-medium">
              {showCreatorView
                ? "You are managing your manuscript. Follow and Support buttons are hidden."
                : "Previewing public reader layout (Follow & Support remain hidden for your own work)."}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href={editStoryHref}>
              <Button
                size="sm"
                className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold text-xs rounded-xl gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Story
              </Button>
            </Link>
            <Link href={manageChaptersHref}>
              <Button
                size="sm"
                variant="outline"
                className="border-stone-300 bg-white text-stone-800 hover:bg-stone-50 font-semibold text-xs rounded-xl gap-1.5"
              >
                <PenLine className="w-3.5 h-3.5 text-[#B8860B]" />
                Edit Chapters
              </Button>
            </Link>
            <Link href="/studio">
              <Button
                size="sm"
                variant="outline"
                className="border-stone-300 bg-white text-stone-700 hover:bg-stone-50 font-medium text-xs rounded-xl gap-1.5"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Studio
              </Button>
            </Link>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setViewAsReader((prev) => !prev)}
              className="text-xs font-semibold text-stone-700 hover:text-stone-950 hover:bg-stone-200/60 rounded-xl gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              {viewAsReader ? "Back to Creator View" : "Preview as Reader"}
            </Button>
          </div>
        </div>
      )}

      {/* Story Header Hero */}
      <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-6 sm:p-10 shadow-sm space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Cover Art */}
          <div className="md:col-span-4 lg:col-span-3 space-y-3">
            <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden border border-stone-200 shadow-md bg-stone-100">
              <Image
                src={currentStory.coverImage}
                alt={currentStory.title}
                fill
                priority
                className="object-cover"
              />
              <div className="absolute top-3 left-3">
                <Badge className="bg-stone-900/80 text-white backdrop-blur-xs text-[10px]">
                  {currentStory.tradition}
                </Badge>
              </div>
            </div>

            {/* Read CTA button under cover */}
            {showCreatorView ? (
              <div className="space-y-2">
                <Link href={`/story/${currentStory.id}/read`} className="block">
                  <Button className="w-full bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold py-6 text-sm rounded-xl shadow-md cursor-pointer">
                    <Play className="w-4 h-4 fill-stone-950 mr-2" />
                    Preview Chapter 1
                  </Button>
                </Link>
                <Link href={editStoryHref} className="block">
                  <Button
                    variant="outline"
                    className="w-full border-stone-300 bg-white hover:bg-stone-50 text-stone-800 font-bold py-5 text-xs rounded-xl gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#B8860B]" />
                    Edit Story Details
                  </Button>
                </Link>
              </div>
            ) : isAuthenticated ? (
              <Link href={`/story/${currentStory.id}/read`} className="block">
                <Button className="w-full bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold py-6 text-sm rounded-xl shadow-md cursor-pointer">
                  <Play className="w-4 h-4 fill-stone-950 mr-2" />
                  Start Reading (Chap 1)
                </Button>
              </Link>
            ) : (
              <Button
                onClick={(e) => handleReadClick(e, 1)}
                className="w-full bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold py-6 text-sm rounded-xl shadow-md gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4 text-stone-950" />
                Start Reading (Chap 1)
              </Button>
            )}
          </div>

          {/* Details & Metadata */}
          <div className="md:col-span-8 lg:col-span-9 space-y-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-[#D4AF37]/10 border border-[#D4AF37]/20 text-[#D4AF37] text-xs font-semibold">
                  {currentStory.mainGenre}
                </Badge>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                    currentStory.status === "completed"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/20"
                  }`}
                >
                  {currentStory.status === "completed" ? "Completed Story" : "Ongoing Manuscript"}
                </span>
                <span className="text-xs text-stone-400">•</span>
                <span className="text-xs text-stone-500 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {currentStory.estimatedReadTime} min read
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-900 font-serif tracking-tight">
                {currentStory.title}
              </h1>
              {currentStory.subtitle && (
                <p className="text-base text-stone-500 font-serif italic">
                  {currentStory.subtitle}
                </p>
              )}
            </div>

            {/* Author Profile Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-stone-50 rounded-2xl border border-stone-200">
              <div className="flex items-center gap-3">
                <Link
                  href={`/profile/${authorProfileSlug}`}
                  className="relative w-12 h-12 rounded-full overflow-hidden border border-[#D4AF37]/30"
                >
                  <Image
                    src={
                      currentStory.authorAvatar ||
                      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=200&auto=format&fit=crop"
                    }
                    alt={currentStory.authorPenName || currentStory.authorName}
                    fill
                    className="object-cover"
                  />
                </Link>
                <div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/profile/${authorProfileSlug}`}
                      className="text-sm font-bold text-stone-900 hover:text-[#D4AF37] font-serif"
                    >
                      {currentStory.authorPenName || currentStory.authorName}
                    </Link>
                    <Badge className="bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/20 text-[10px]">
                      {isAuthorViewing ? "You (Creator)" : "Storyteller"}
                    </Badge>
                  </div>
                  <p className="text-xs text-stone-500 line-clamp-1 max-w-sm">
                    {currentStory.authorBio || "Living folklore archivist and traditional storyteller."}
                  </p>
                </div>
              </div>

              {!isAuthorViewing ? (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsFollowing(!isFollowing)}
                    className={`border-stone-300 text-xs rounded-xl ${
                      isFollowing
                        ? "bg-[#D4AF37]/10 border-[#D4AF37]/20 text-[#D4AF37] font-semibold"
                        : "bg-white text-stone-700"
                    }`}
                  >
                    {isFollowing ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5 mr-1 text-[#D4AF37]" /> Following
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5 mr-1" /> Follow Author
                      </>
                    )}
                  </Button>

                  <Button
                    size="sm"
                    onClick={() => setShowSupportModal(true)}
                    className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 text-xs font-bold rounded-xl shadow-xs"
                  >
                    <Heart className="w-3.5 h-3.5 mr-1 fill-stone-950" />
                    Support Author
                  </Button>
                </div>
              ) : showCreatorView ? (
                <div className="flex items-center gap-2">
                  <Link href={manageChaptersHref}>
                    <Button
                      size="sm"
                      className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 text-xs font-bold rounded-xl shadow-xs gap-1.5"
                    >
                      <PenLine className="w-3.5 h-3.5" />
                      Manage Chapters
                    </Button>
                  </Link>
                </div>
              ) : null}
            </div>

            {/* Synopsis */}
            <div className="space-y-2">
              <h2 className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                Synopsis
              </h2>
              <p className="text-stone-700 text-sm leading-relaxed whitespace-pre-line">
                {currentStory.synopsis}
              </p>
            </div>

            {/* Sub-genres & Tags */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-stone-900 uppercase tracking-wider block">
                Sub-genres & Folklore Themes
              </span>
              <div className="flex flex-wrap gap-1.5">
                {currentStory.subGenres.map((sub) => (
                  <span
                    key={sub}
                    className="text-xs px-2.5 py-1 bg-stone-100 text-stone-700 rounded-lg border border-stone-200 font-medium"
                  >
                    {sub}
                  </span>
                ))}
                {currentStory.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2.5 py-1 bg-stone-50 text-stone-500 rounded-lg border border-stone-200"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Interactive Metrics & Social Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-stone-100 text-xs">
              <div className="flex items-center gap-4 text-stone-600 font-medium">
                <span className="flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-stone-400" />
                  <strong className="text-stone-900">{currentStory.readsCount.toLocaleString()}</strong> Reads
                </span>
                <span className="flex items-center gap-1.5">
                  <Heart className="w-4 h-4 text-[#D4AF37]" />
                  <strong className="text-stone-900">{displayedLikesCount}</strong> Likes
                </span>
                <span className="flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-stone-400" />
                  <strong className="text-stone-900">{currentStory.commentsCount}</strong> Comments
                </span>
                {showCreatorView && (
                  <span className="flex items-center gap-1.5">
                    <Bookmark className="w-4 h-4 text-stone-400" />
                    <strong className="text-stone-900">{currentStory.bookmarksCount.toLocaleString()}</strong> Bookmarks
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!showCreatorView && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleLikeToggle}
                      className={`border-stone-300 rounded-xl ${
                        isLiked ? "bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#D4AF37] font-semibold" : "bg-white text-stone-700"
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 mr-1.5 ${isLiked ? "fill-[#D4AF37] text-[#D4AF37]" : ""}`} />
                      {isLiked ? "Liked" : "Like"}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleBookmark(currentStory.id)}
                      className={`border-stone-300 rounded-xl ${
                        bookmarked ? "bg-[#D4AF37]/10 border-[#D4AF37]/20 text-[#D4AF37] font-semibold" : "bg-white text-stone-700"
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 mr-1.5 ${bookmarked ? "fill-[#D4AF37] text-[#D4AF37]" : ""}`} />
                      {bookmarked ? "Bookmarked" : "Bookmark"}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleFavorite(currentStory.id)}
                      className={`border-stone-300 rounded-xl ${
                        favorited ? "bg-[#D4AF37]/10 border-[#D4AF37]/20 text-[#D4AF37] font-semibold" : "bg-white text-stone-700"
                      }`}
                    >
                      <Sparkles className={`w-3.5 h-3.5 mr-1.5 ${favorited ? "fill-[#D4AF37] text-[#D4AF37]" : ""}`} />
                      {favorited ? "Favorited" : "Favorite"}
                    </Button>
                  </>
                )}

                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleShare}
                  className="border-stone-300 bg-white text-stone-700 rounded-xl"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5 mr-1.5" /> Share
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chapter List & Table of Contents */}
      <div className="space-y-4 bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="space-y-0.5">
            <h2 className="text-xl font-bold text-stone-900 font-serif">
              Chapters & Oral Episodes ({chapters.length})
            </h2>
            <p className="text-xs text-stone-500">
              {showCreatorView
                ? "Edit existing chapters or preview how they read for your audience."
                : "Select any chapter to begin or resume your interactive narrative."}
            </p>
          </div>
          {showCreatorView ? (
            <div className="flex items-center gap-2">
              <Link href={manageChaptersHref}>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-stone-300 bg-white hover:bg-stone-50 text-stone-800 font-bold rounded-xl gap-1.5 cursor-pointer"
                >
                  <PenLine className="w-3.5 h-3.5 text-[#B8860B]" />
                  Manage Chapters
                </Button>
              </Link>
              <Link href={`/story/${currentStory.id}/read`}>
                <Button size="sm" className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold rounded-xl cursor-pointer">
                  Preview Chapter 1
                </Button>
              </Link>
            </div>
          ) : isAuthenticated ? (
            <Link href={`/story/${currentStory.id}/read`}>
              <Button size="sm" className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold rounded-xl cursor-pointer">
                Read Chapter 1
              </Button>
            </Link>
          ) : (
            <Button
              size="sm"
              onClick={(e) => handleReadClick(e, 1)}
              className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold rounded-xl gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Read Chapter 1
            </Button>
          )}
        </div>

        <div className="divide-y divide-stone-100">
          {chapters.map((chapter) => {
            const editChapterHref = `/studio/new/write?storyId=${encodeURIComponent(currentStory.id)}&chapterId=${encodeURIComponent(chapter.id)}`;

            if (showCreatorView) {
              return (
                <div
                  key={chapter.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-stone-50 rounded-2xl transition-all group"
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center font-bold text-sm shrink-0 font-serif">
                      {chapter.number}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/story/${currentStory.id}/read?chapter=${chapter.number}`}
                          className="text-sm font-bold text-stone-900 hover:text-[#D4AF37] transition-colors truncate"
                        >
                          {chapter.title}
                        </Link>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-semibold uppercase py-0 px-1.5 shrink-0 ${
                            chapter.status === "draft"
                              ? "bg-stone-100 text-stone-600 border-stone-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {chapter.status || "published"}
                        </Badge>
                      </div>
                      <p className="text-xs text-stone-500 truncate max-w-xl">
                        {chapter.summary}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-stone-400 shrink-0">
                    <span className="hidden sm:flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {chapter.readTimeMinutes}m
                    </span>
                    <span className="hidden sm:flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 text-stone-300" /> {chapter.likesCount}
                    </span>
                    <Link href={editChapterHref}>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs font-bold rounded-xl gap-1.5 h-8"
                      >
                        <Pencil className="w-3 h-3 text-[#B8860B]" />
                        Edit
                      </Button>
                    </Link>
                    <Link href={`/story/${currentStory.id}/read?chapter=${chapter.number}`}>
                      <Button
                        size="sm"
                        className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 text-xs font-bold rounded-xl h-8"
                      >
                        Preview
                      </Button>
                    </Link>
                  </div>
                </div>
              );
            }

            return (
              <Link
                key={chapter.id}
                href={`/story/${currentStory.id}/read?chapter=${chapter.number}`}
                onClick={(e) => handleReadClick(e, chapter.number)}
                className="flex items-center justify-between p-4 hover:bg-stone-50 rounded-2xl transition-all group"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] flex items-center justify-center font-bold text-sm shrink-0 font-serif">
                    {chapter.number}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-stone-900 group-hover:text-[#D4AF37] transition-colors truncate">
                        {chapter.title}
                      </h3>
                      {!isAuthenticated && (
                        <Badge className="bg-stone-100 hover:bg-stone-100 text-stone-600 border border-stone-200 text-[10px] font-semibold py-0 px-1.5 gap-1 shrink-0">
                          <Lock className="w-2.5 h-2.5 text-[#B8860B]" />
                          Member
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 truncate max-w-xl">
                      {chapter.summary}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs text-stone-400 shrink-0 ml-4">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {chapter.readTimeMinutes}m
                  </span>
                  <span className="flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-stone-300 group-hover:text-[#D4AF37]" /> {chapter.likesCount}
                  </span>
                  {!isAuthenticated ? (
                    <span className="text-xs font-bold text-[#B8860B] group-hover:underline flex items-center gap-1">
                      Unlock <Lock className="w-3 h-3" />
                    </span>
                  ) : (
                    <ArrowRight className="w-4 h-4 text-stone-300 group-hover:text-[#D4AF37] group-hover:translate-x-1 transition-all" />
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Reader Comments & Reflections Section */}
      <StoryCommentsSection
        storyId={currentStory.id}
        storyTitle={currentStory.title}
        initialCommentsCount={currentStory.commentsCount}
      />

      {/* Support Author Dialog (hidden when creator views own story) */}
      {!isAuthorViewing && (
        <SupportAuthorDialog
          story={currentStory}
          isOpen={showSupportModal}
          onClose={() => setShowSupportModal(false)}
        />
      )}

      {/* Story Reading Authentication Gate Dialog */}
      <StoryReadingAuthDialog
        story={currentStory}
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        selectedChapterNumber={selectedChapterNumber}
      />
    </div>
  );
}
