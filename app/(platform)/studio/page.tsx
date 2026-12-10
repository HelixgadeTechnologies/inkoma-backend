"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Story } from "@/types";
import {
  Plus,
  Eye,
  Heart,
  ChevronRight,
  ChevronDown,
  MoreHorizontal,
  List,
  StickyNote,
  Users,
  Globe,
  FileText,
  HelpCircle,
  GraduationCap,
  PenLine,
  BookOpen,
  Pencil,
  Trash2,
  FileUp,
  X,
} from "lucide-react";
import { AuthGuard } from "@/components/shared/auth-guard";
import { useAuth } from "@/hooks/useAuth";
import { getStoriesByAuthor, deleteStory } from "@/src/services/storyService";
import { PdfStoryUploader } from "@/components/features/editor/pdf-story-uploader";

// ─── helpers ──────────────────────────────────────────────────────────────────

function formatCount(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
}

function formatWords(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
}

// Progress bar for each story — derived from status
function storyProgress(story: Story): number {
  if (story.status === "completed") return 100;
  if (story.status === "ongoing") {
    // use chapters as rough proxy capped at 90%
    const total = story.totalChapters || 1;
    return Math.min(90, Math.round((total / (total + 2)) * 100));
  }
  return 35; // draft
}

const STATUS_CONFIG: Record<
  string,
  { label: string; className: string }
> = {
  ongoing: {
    label: "ONGOING",
    className:
      "bg-[#D4AF37]/15 text-[#B8860B] border border-[#D4AF37]/40 font-bold",
  },
  completed: {
    label: "COMPLETED",
    className:
      "bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold",
  },
  draft: {
    label: "DRAFT",
    className:
      "bg-stone-100 text-stone-600 border border-stone-300 font-bold",
  },
};

// ─── Writer Tools ──────────────────────────────────────────────────────────────

const WRITER_TOOLS = [
  { icon: List, label: "Outline" },
  { icon: StickyNote, label: "Notes" },
  { icon: Users, label: "Characters" },
  { icon: Globe, label: "Worldbuilding" },
  { icon: FileText, label: "Templates" },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function StudioPage() {
  const router = useRouter();
  const [overviewPeriod, setOverviewPeriod] = useState("This Month");
  const [showPeriodMenu, setShowPeriodMenu] = useState(false);
  const [isPdfUploaderOpen, setIsPdfUploaderOpen] = useState(false);
  const [isContinuePickerOpen, setIsContinuePickerOpen] = useState(false);
  const { user: authUser, profile } = useAuth();

  const [stories, setStories] = useState<Story[]>([]);
  const [loadingStories, setLoadingStories] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadStories() {
      setLoadingStories(true);
      if (authUser?.id) {
        try {
            const authorStories = await getStoriesByAuthor(authUser.id, profile?.username);
            if (isMounted) {
              setStories(authorStories);
              setLoadingStories(false);
              return;
            }
          } catch (err) {
            console.warn("[StudioPage] Load error:", err);
          }
        }

      try {
          const stored = localStorage.getItem("inkoma_custom_stories");
          if (stored && isMounted) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setStories(parsed);
              setLoadingStories(false);
              return;
            }
          }
        } catch { }

        if (isMounted) {
          setStories([]);
          setLoadingStories(false);
        }
      }

      loadStories();
      return () => {
        isMounted = false;
      };
}, [authUser?.id, profile?.username]);

const handleDeleteStory = async (storyId: string, e: React.MouseEvent) => {
  e.preventDefault();
  e.stopPropagation();
  if (window.confirm("Are you sure you want to permanently delete this story?")) {
    await deleteStory(storyId);
    setStories((prev) => prev.filter((s) => s.id !== storyId));
  }
};

const handleEditStory = (story: Story, e: React.MouseEvent) => {
  e.preventDefault();
  e.stopPropagation();
  const firstChapterId = story.chapters?.[0]?.id;
  router.push(
    firstChapterId
      ? `/studio/new/write?storyId=${story.id}&chapterId=${firstChapterId}`
      : `/studio/new/write?storyId=${story.id}`
  );
};

// Continue writing: pick a story and land on its last chapter so new chapters can be added.
const handleContinueWriting = (story: Story) => {
  setIsContinuePickerOpen(false);
  const chapters = story.chapters || [];
  const lastChapter = chapters[chapters.length - 1];
  router.push(
    lastChapter
      ? `/studio/new/write?storyId=${story.id}&chapterId=${lastChapter.id}`
      : `/studio/new/write?storyId=${story.id}`
  );
};

const statsStories = stories.length;
const statsChapters = stories.reduce((acc, s) => acc + (s.totalChapters || s.chapters?.length || 0), 0);
const statsWords = stories.reduce(
  (acc, s) =>
    acc +
    (s.chapters?.reduce(
      (w, c) => w + (c.content ? c.content.trim().split(/\s+/).filter(Boolean).length : 0),
      0
    ) || 0),
  0
);
const statsReaders = profile?.followersCount ?? 0;

return (
  <AuthGuard featureName="Creator Studio">
    <div className="space-y-6 pb-20">

      {/* ── 1. Page Header ── */}
      <div className="space-y-0.5 pt-2">
        <h1 className="text-3xl font-extrabold text-stone-900 tracking-tight font-serif">
          Studio
        </h1>
        <p className="text-sm text-stone-500 font-medium">
          Write. Create. Inspire.
        </p>
      </div>

      {/* ── 2. Quick Action Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Create New Story */}
          <Link
            href="/studio/new"
            onClick={() => {
              if (typeof window !== "undefined") {
                localStorage.removeItem("inkoma_editing_story_id");
              }
            }}
          >
            <div className="group flex items-center gap-3 p-4 rounded-2xl border border-stone-200 bg-white hover:border-[#D4AF37]/50 hover:shadow-md transition-all cursor-pointer h-full">
              <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 flex items-center justify-center shrink-0 group-hover:bg-[#D4AF37]/20 transition-colors">
                <PenLine className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-stone-900 leading-tight">
                  Create New Story
                </p>
                <p className="text-xs text-stone-500 leading-tight mt-0.5">
                  Start writing your next masterpiece.
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
            </div>
          </Link>

          {/* Upload PDF Manuscript */}
          <div
            onClick={() => setIsPdfUploaderOpen(true)}
            className="group flex items-center gap-3 p-4 rounded-2xl border border-stone-200 bg-white hover:border-[#D4AF37]/50 hover:shadow-md transition-all cursor-pointer h-full"
          >
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center shrink-0 group-hover:bg-[#D4AF37]/25 transition-colors">
              <FileUp className="w-5 h-5 text-[#B8860B]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-stone-900 leading-tight">
                Upload PDF Story
              </p>
              <p className="text-xs text-stone-500 leading-tight mt-0.5">
                Auto-segment chapters &amp; stats.
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
          </div>

          {/* Continue Writing */}
          <button
            type="button"
            onClick={() => setIsContinuePickerOpen(true)}
            className="group flex items-center gap-3 p-4 rounded-2xl border border-stone-200 bg-white hover:border-[#D4AF37]/50 hover:shadow-md transition-all cursor-pointer h-full w-full text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/10 flex items-center justify-center shrink-0 group-hover:bg-[#D4AF37]/20 transition-colors">
              <BookOpen className="w-5 h-5 text-[#D4AF37]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-stone-900 leading-tight">
                Continue Writing
              </p>
              <p className="text-xs text-stone-500 leading-tight mt-0.5">
                Pick a story and add more chapters.
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
          </button>
      </div>

      {/* ── 3. Writing Overview ── */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
        {/* Header row */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-stone-900">
            Your Writing Overview
          </h2>
          <button
            onClick={() => setShowPeriodMenu((p) => !p)}
            className="relative flex items-center gap-1 text-xs font-semibold text-[#D4AF37] hover:text-[#B8860B] transition-colors"
          >
            {overviewPeriod}
            <ChevronDown className="w-3.5 h-3.5" />
            {showPeriodMenu && (
              <div className="absolute top-6 right-0 bg-white border border-stone-200 rounded-xl shadow-lg z-10 py-1 min-w-[120px]">
                {["This Week", "This Month", "All Time"].map((p) => (
                  <button
                    key={p}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOverviewPeriod(p);
                      setShowPeriodMenu(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-xs font-medium hover:bg-stone-50 transition-colors ${p === overviewPeriod
                        ? "text-[#D4AF37] font-bold"
                        : "text-stone-700"
                      }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </button>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-4 gap-3">
          {/* Stories */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-stone-400" />
              <span className="text-xl font-extrabold text-stone-900 font-serif">
                {statsStories}
              </span>
            </div>
            <span className="text-[11px] text-stone-500 font-medium">
              Stories
            </span>
          </div>

          {/* Chapters */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-stone-400" />
              <span className="text-xl font-extrabold text-stone-900 font-serif">
                {statsChapters}
              </span>
            </div>
            <span className="text-[11px] text-stone-500 font-medium">
              Chapters
            </span>
          </div>

          {/* Words Written */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1.5">
              <Pencil className="w-4 h-4 text-stone-400" />
              <span className="text-xl font-extrabold text-stone-900 font-serif">
                {formatWords(statsWords)}
              </span>
            </div>
            <span className="text-[11px] text-stone-500 font-medium text-center leading-tight">
              Words Written
            </span>
          </div>

          {/* Readers */}
          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1.5">
              {/* star icon proxy */}
              <svg
                className="w-4 h-4 text-stone-400"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l2.019 6.218a1 1 0 00.95.69h6.536c.969 0 1.371 1.24.588 1.81l-5.293 3.846a1 1 0 00-.364 1.118l2.019 6.218c.3.921-.755 1.688-1.54 1.118l-5.293-3.846a1 1 0 00-1.176 0l-5.293 3.846c-.785.57-1.84-.197-1.54-1.118l2.019-6.218a1 1 0 00-.364-1.118L2.43 11.645c-.783-.57-.381-1.81.588-1.81h6.536a1 1 0 00.95-.69l2.019-6.218z"
                />
              </svg>
              <span className="text-xl font-extrabold text-stone-900 font-serif">
                {statsReaders}
              </span>
            </div>
            <span className="text-[11px] text-stone-500 font-medium">
              Readers
            </span>
          </div>
        </div>
      </div>

      {/* ── 4. My Stories ── */}
      <div className="space-y-3">
        {/* Section header */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-stone-900 font-serif">
            My Stories
          </h2>
          <Link
            href="/studio"
            className="flex items-center gap-0.5 text-xs font-semibold text-[#D4AF37] hover:text-[#B8860B] transition-colors"
          >
            View all
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Story cards */}
        {loadingStories ? (
          <div className="rounded-2xl border border-stone-200 bg-white divide-y divide-stone-100">
            {[1, 2].map((i) => (
              <div key={i} className="p-4 flex items-center gap-3 animate-pulse">
                <div className="w-14 h-14 rounded-xl bg-stone-100 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 bg-stone-100 rounded" />
                  <div className="h-4 w-48 bg-stone-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : stories.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center space-y-3">
            <BookOpen className="w-9 h-9 text-stone-300 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-stone-900 font-serif">
                No uploaded books yet
              </p>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Create a new story or upload a PDF manuscript to see your books and edit chapters here.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden divide-y divide-stone-100">
            {stories.map((story) => {
              const progress = storyProgress(story);
              const statusCfg =
                STATUS_CONFIG[story.status] ?? STATUS_CONFIG.draft;
              const updatedLabel =
                story.status === "ongoing"
                  ? "Last updated 2 days ago"
                  : story.status === "completed"
                    ? "Last updated 1 week ago"
                    : "Last updated 3 days ago";

              return (
                <Link
                  key={story.id}
                  href={`/story/${story.id}`}
                  className="block p-4 space-y-3 hover:bg-stone-50/70 active:bg-stone-100 transition-colors cursor-pointer group"
                >
                  {/* Top row: cover + info + actions */}
                  <div className="flex items-start gap-3">
                    {/* Cover image */}
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-stone-200 bg-stone-100 flex items-center justify-center group-hover:border-[#D4AF37]/40 transition-colors">
                        {story.coverImage ? (
                          <Image
                            src={story.coverImage}
                            alt={story.title}
                            fill
                            unoptimized
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <BookOpen className="w-5 h-5 text-[#B8860B]" />
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full ${statusCfg.className}`}
                          >
                            {statusCfg.label}
                          </span>
                          <span className="text-[11px] text-stone-500">
                            •{" "}
                            {story.totalChapters ||
                              story.chapters?.length ||
                              1}{" "}
                            Chapters
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-stone-900 font-serif leading-snug truncate group-hover:text-[#B8860B] transition-colors">
                          {story.title}
                        </h3>
                        <p className="text-[11px] text-stone-400">{updatedLabel}</p>
                      </div>

                      {/* Stats + overflow menu */}
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="flex items-center gap-1 text-[11px] text-stone-500">
                          <Eye className="w-3.5 h-3.5" />
                          <span>{formatCount(story.readsCount)}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-stone-500">
                          <Heart className="w-3.5 h-3.5" />
                          <span>{formatCount(story.likesCount)}</span>
                        </div>
                        {/* Edit Story Button */}
                        <button
                          onClick={(e) => handleEditStory(story, e)}
                          title="Edit Story / Chapters"
                          className="p-1 rounded-lg text-stone-400 hover:text-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        {/* Delete Story Button */}
                        <button
                          onClick={(e) => handleDeleteStory(story.id, e)}
                          title="Delete Story"
                          className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Progress bar row */}
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#D4AF37] rounded-full transition-all duration-500"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-stone-500 shrink-0">
                        {progress}%
                      </span>
                    </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* ── 5. Writer Tools ── */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-stone-900 font-serif">
          Writer Tools
        </h2>
        <div className="grid grid-cols-5 gap-2">
          {WRITER_TOOLS.map(({ icon: Icon, label }) => (
            <button
              key={label}
              className="group flex flex-col items-center gap-2 p-3 rounded-2xl border border-stone-200 bg-white hover:border-[#D4AF37]/50 hover:bg-[#D4AF37]/5 transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-stone-50 group-hover:bg-[#D4AF37]/10 flex items-center justify-center transition-colors border border-stone-200 group-hover:border-[#D4AF37]/30">
                <Icon className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <span className="text-[10px] font-semibold text-stone-600 text-center leading-tight">
                {label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* ── 6. Resources & Help ── */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-stone-900 font-serif">
          Resources &amp; Help
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {/* Help Centre */}
          <div className="group flex items-center gap-3 p-4 rounded-2xl border border-stone-200 bg-white hover:border-[#D4AF37]/50 hover:shadow-md transition-all cursor-pointer">
            <div className="w-10 h-10 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-center shrink-0 group-hover:bg-[#D4AF37]/10 group-hover:border-[#D4AF37]/30 transition-all">
              <HelpCircle className="w-5 h-5 text-[#D4AF37]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-stone-900 leading-tight">
                Help Centre
              </p>
              <p className="text-[10px] text-stone-500 leading-tight mt-0.5">
                Get answers to common questions about writing and publishing.
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
          </div>

          {/* Writer Tips */}
          <div className="group flex items-center gap-3 p-4 rounded-2xl border border-stone-200 bg-white hover:border-[#D4AF37]/50 hover:shadow-md transition-all cursor-pointer">
            <div className="w-10 h-10 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-center shrink-0 group-hover:bg-[#D4AF37]/10 group-hover:border-[#D4AF37]/30 transition-all">
              <GraduationCap className="w-5 h-5 text-[#D4AF37]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-stone-900 leading-tight">
                Writer Tips
              </p>
              <p className="text-[10px] text-stone-500 leading-tight mt-0.5">
                Practical guides and tips to improve your writing.
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
          </div>
        </div>
      </div>

      {/* Continue Writing — Story Picker */}
      {isContinuePickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 backdrop-blur-sm p-4"
          onClick={() => setIsContinuePickerOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-900 font-serif">
                  Continue Writing
                </h3>
                <p className="text-xs text-stone-500">
                  Pick a story to keep writing and add more chapters.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsContinuePickerOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto divide-y divide-stone-100">
              {stories.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <BookOpen className="w-8 h-8 text-stone-300 mx-auto" />
                  <p className="text-sm font-semibold text-stone-700">
                    No stories yet
                  </p>
                  <p className="text-xs text-stone-500">
                    Create your first story to start writing.
                  </p>
                  <Link
                    href="/studio/new"
                    onClick={() => setIsContinuePickerOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#c49f27] text-stone-950 text-xs font-bold px-4 py-2 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create New Story
                  </Link>
                </div>
              ) : (
                stories.map((story) => {
                  const statusCfg =
                    STATUS_CONFIG[story.status] ?? STATUS_CONFIG.draft;
                  const chapterCount =
                    story.totalChapters || story.chapters?.length || 0;
                  return (
                    <button
                      key={story.id}
                      type="button"
                      onClick={() => handleContinueWriting(story)}
                      className="w-full flex items-center gap-3 p-4 text-left hover:bg-stone-50 transition-colors"
                    >
                        <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-stone-200 bg-stone-100 flex items-center justify-center">
                          {story.coverImage ? (
                            <Image
                              src={story.coverImage}
                              alt={story.title}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          ) : (
                            <BookOpen className="w-4 h-4 text-[#B8860B]" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-stone-900 font-serif truncate">
                            {story.title}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-stone-500">
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded-full ${statusCfg.className}`}
                            >
                              {statusCfg.label}
                            </span>
                            <span>
                              {chapterCount}{" "}
                              {chapterCount === 1 ? "Chapter" : "Chapters"}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* PDF Manuscript Upload Dialog */}
      <PdfStoryUploader
        open={isPdfUploaderOpen}
        onOpenChange={setIsPdfUploaderOpen}
        onImportedSuccess={(story) => {
          setStories((prev) => [story, ...prev.filter((s) => s.id !== story.id)]);
        }}
      />

    </div>
  </AuthGuard>
);
}
