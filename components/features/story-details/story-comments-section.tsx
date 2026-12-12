"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { StoryComment } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import {
  getStoryComments,
  postStoryComment,
  toggleCommentLike,
  deleteStoryComment,
  isCommentAuthor,
} from "@/src/services/commentService";
import {
  MessageSquare,
  ThumbsUp,
  CornerDownRight,
  Send,
  Sparkles,
  MoreHorizontal,
  Trash2,
  CheckCircle2,
  Heart,
  Smile,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface StoryCommentsSectionProps {
  storyId: string;
  storyTitle: string;
  initialCommentsCount?: number;
}

export function StoryCommentsSection({
  storyId,
  storyTitle,
  initialCommentsCount = 0,
}: StoryCommentsSectionProps) {
  const { user, profile } = useAuth();
  const currentUserName = profile?.displayName || "Reader";
  const currentUserAvatar = profile?.avatarUrl || "";

  const [comments, setComments] = useState<StoryComment[]>([]);
  const [newCommentText, setNewCommentText] = useState("");
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sortBy, setSortBy] = useState<"top" | "newest">("top");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isCancelled = false;
    async function load() {
      setLoading(true);
      try {
        const fetched = await getStoryComments(storyId);
        if (!isCancelled) {
          setComments(fetched);
        }
      } catch (err) {
        console.warn("[CommentsSection] Error loading comments:", err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }
    if (storyId) {
      load();
    }
    return () => {
      isCancelled = true;
    };
  }, [storyId]);

  const totalCount = comments.reduce(
    (acc, c) => acc + 1 + (c.replies ? c.replies.length : 0),
    0
  );

  const handleUpvote = async (commentId: string, isReply = false, parentId?: string) => {
    if (isReply && parentId) {
      setComments((prev) =>
        prev.map((parent) => {
          if (parent.id === parentId && parent.replies) {
            return {
              ...parent,
              replies: parent.replies.map((reply) => {
                if (reply.id === commentId) {
                  const hasUpvoted = !reply.hasUpvoted;
                  return {
                    ...reply,
                    hasUpvoted,
                    upvotesCount: hasUpvoted
                      ? reply.upvotesCount + 1
                      : Math.max(0, reply.upvotesCount - 1),
                  };
                }
                return reply;
              }),
            };
          }
          return parent;
        })
      );
    } else {
      setComments((prev) =>
        prev.map((c) => {
          if (c.id === commentId) {
            const hasUpvoted = !c.hasUpvoted;
            return {
              ...c,
              hasUpvoted,
              upvotesCount: hasUpvoted ? c.upvotesCount + 1 : Math.max(0, c.upvotesCount - 1),
            };
          }
          return c;
        })
      );
    }

    try {
      await toggleCommentLike(commentId);
    } catch (err) {
      console.warn("Failed to toggle comment like:", err);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCommentText.trim();
    if (!trimmed || isSubmitting) return;

    setCommentError(null);
    setIsSubmitting(true);
    try {
      const created = await postStoryComment(storyId, { content: trimmed });
      if (created) {
        setComments((prev) => [created, ...prev]);
        setNewCommentText("");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to post comment.";
      setCommentError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePostReply = async (parentId: string) => {
    const trimmed = replyText.trim();
    if (!trimmed || isReplying) return;

    setCommentError(null);
    setIsReplying(true);
    try {
      const created = await postStoryComment(storyId, {
        content: trimmed,
        parentCommentId: parentId,
      });
      if (created) {
        setComments((prev) =>
          prev.map((parent) => {
            if (parent.id === parentId) {
              return {
                ...parent,
                replies: [...(parent.replies || []), created],
              };
            }
            return parent;
          })
        );
        setReplyText("");
        setReplyingToId(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to post reply.";
      setCommentError(msg);
    } finally {
      setIsReplying(false);
    }
  };

  const handleDeleteComment = async (commentId: string, parentId?: string) => {
    if (!commentId || deletingCommentId) return;

    const previousComments = comments;
    setCommentError(null);
    setDeletingCommentId(commentId);

    if (parentId) {
      setComments((prev) =>
        prev.map((p) => {
          if (p.id === parentId && p.replies) {
            return {
              ...p,
              replies: p.replies.filter((r) => r.id !== commentId),
            };
          }
          return p;
        })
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

  const sortedComments = [...comments].sort((a, b) => {
    if (sortBy === "top") return b.upvotesCount - a.upvotesCount;
    return 0; // default order
  });

  return (
    <div className="space-y-6 bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D4AF37] text-stone-950 shadow-md">
            <MessageSquare className="h-5 w-5 fill-current text-stone-950" />
          </div>
          <div>
            <h2 className="text-xl font-bold font-serif text-stone-900 tracking-tight">
              Reader Reflections & Discussion
            </h2>
            <p className="text-xs text-stone-500 font-medium">
              Join the storyteller circle and share your thoughts on &ldquo;{storyTitle}&rdquo;
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Badge className="bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/20 text-xs px-3 py-1 font-semibold">
            {totalCount} Comments
          </Badge>
          <div className="flex items-center gap-1.5 text-xs text-stone-500 font-medium">
            <span>Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-stone-50 border border-stone-200 rounded-lg px-2 py-1 text-stone-800 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[#D4AF37]"
            >
              <option value="top">🔥 Top Upvoted</option>
              <option value="newest">✨ Newest First</option>
            </select>
          </div>
        </div>
      </div>

      {/* New Comment Input Box */}
      <form onSubmit={handlePostComment} className="space-y-3 p-4 bg-stone-50/80 rounded-2xl border border-stone-200">
        <div className="flex items-start gap-3">
          <div className="relative w-10 h-10 rounded-full overflow-hidden border border-[#D4AF37]/30 flex-shrink-0 bg-stone-200">
            {currentUserAvatar ? (
              <Image
                src={currentUserAvatar}
                alt={currentUserName}
                fill
                unoptimized
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-stone-600">
                {currentUserName.charAt(0)}
              </div>
            )}
          </div>
          <div className="flex-1 space-y-2">
            <textarea
              rows={3}
              value={newCommentText}
              onChange={(e) => {
                setNewCommentText(e.target.value);
                if (commentError) setCommentError(null);
              }}
              placeholder={`Share your thoughts on ${storyTitle}, moral choices, or cultural connections...`}
              className="w-full p-3 text-xs sm:text-sm bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 focus:border-[#D4AF37] text-stone-900 placeholder:text-stone-400 resize-none"
            />
            {commentError && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 font-medium">
                {commentError}
              </p>
            )}

            {/* Quick Emoji Reaction Shortcuts */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1 text-xs">
                <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider mr-1">
                  Quick React:
                </span>
                {["📜 Magnificent Lore!", "👏 Spoken like a Griot", "🕷️ Anansi approved!", "❤️ Deeply moving"].map(
                  (reaction) => (
                    <button
                      key={reaction}
                      type="button"
                      onClick={() =>
                        setNewCommentText((prev) => (prev ? `${prev} ${reaction}` : reaction))
                      }
                      className="px-2.5 py-1 rounded-full bg-white border border-stone-200 text-[11px] font-medium text-stone-600 hover:border-[#D4AF37] hover:text-[#D4AF37] transition-all"
                    >
                      {reaction}
                    </button>
                  )
                )}
              </div>

              <Button
                type="submit"
                disabled={isSubmitting || !newCommentText.trim()}
                className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold text-xs px-5 py-2 rounded-xl shadow-md gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Post Comment
              </Button>
            </div>
          </div>
        </div>
      </form>

      {/* Comments List */}
      <div className="space-y-4 pt-2">
        {loading && comments.length === 0 ? (
          <div className="space-y-3 py-2">
            {[1, 2, 3].map((n) => (
              <div key={n} className="p-4 sm:p-5 bg-white rounded-2xl border border-stone-200 animate-pulse space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-stone-200" />
                  <div className="space-y-1.5 flex-1">
                    <div className="w-28 h-3 bg-stone-200 rounded" />
                    <div className="w-16 h-2 bg-stone-100 rounded" />
                  </div>
                </div>
                <div className="w-full h-3 bg-stone-100 rounded" />
                <div className="w-3/4 h-3 bg-stone-100 rounded" />
              </div>
            ))}
          </div>
        ) : sortedComments.length === 0 ? (
          <div className="text-center py-8 text-stone-500 text-xs font-medium">
            Be the first storyteller to leave a comment on this manuscript!
          </div>
        ) : (
          sortedComments.map((comment) => (
            <div
              key={comment.id}
              className="p-4 sm:p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs space-y-3 transition-all hover:border-stone-300"
            >
              {/* Comment Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="relative w-10 h-10 rounded-full overflow-hidden border border-stone-200 shrink-0">
                    <Image
                      src={
                        comment.authorAvatar ||
                        "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=200"
                      }
                      alt={comment.authorName}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-stone-900 font-serif">
                        {comment.authorName}
                      </span>
                      {comment.authorName.includes("(Author)") && (
                        <Badge className="bg-[#D4AF37] text-stone-950 text-[10px] py-0 px-2 font-bold">
                          Author
                        </Badge>
                      )}
                    </div>
                    <span className="text-[11px] text-stone-400 font-medium">
                      {comment.createdAt}
                    </span>
                  </div>
                </div>

                {isCommentAuthor(comment, user, profile) && (
                  <button
                    type="button"
                    disabled={deletingCommentId === comment.id}
                    onClick={() => handleDeleteComment(comment.id)}
                    className="text-stone-400 hover:text-rose-600 disabled:opacity-50 p-1 transition-colors"
                    title="Delete comment"
                    aria-label="Delete comment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Comment Text */}
              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed font-normal pl-1">
                {comment.content}
              </p>

              {/* Actions Bar */}
              <div className="flex items-center gap-4 text-xs pt-1 border-t border-stone-100">
                <button
                  onClick={() => handleUpvote(comment.id)}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                    comment.hasUpvoted
                      ? "bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/20"
                      : "bg-stone-50 text-stone-600 hover:bg-stone-100 border border-stone-200"
                  }`}
                >
                  <ThumbsUp
                    className={`w-3.5 h-3.5 ${
                      comment.hasUpvoted ? "fill-[#D4AF37] text-[#D4AF37]" : ""
                    }`}
                  />
                  <span>{comment.upvotesCount}</span>
                </button>

                <button
                  onClick={() =>
                    setReplyingToId(replyingToId === comment.id ? null : comment.id)
                  }
                  className="flex items-center gap-1 text-stone-500 hover:text-[#D4AF37] font-semibold text-xs transition-colors"
                >
                  <CornerDownRight className="w-3.5 h-3.5" />
                  Reply
                </button>
              </div>

              {/* Inline Reply Input Box */}
              {replyingToId === comment.id && (
                <div className="mt-3 pl-4 border-l-2 border-[#D4AF37] space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => {
                        setReplyText(e.target.value);
                        if (commentError) setCommentError(null);
                      }}
                      placeholder={`Replying to ${comment.authorName}...`}
                      className="flex-1 px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#D4AF37]"
                    />
                    <Button
                      size="sm"
                      disabled={isReplying || !replyText.trim()}
                      onClick={() => handlePostReply(comment.id)}
                      className="bg-[#D4AF37] hover:bg-[#B89628] text-stone-950 font-bold text-xs h-8 px-3 rounded-lg"
                    >
                      {isReplying ? "Posting..." : "Reply"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setReplyingToId(null)}
                      className="text-stone-500 text-xs h-8 px-2"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Nested Replies */}
              {comment.replies && comment.replies.length > 0 && (
                <div className="mt-3 pt-3 border-t border-stone-100 space-y-3 pl-4 sm:pl-6 border-l-2 border-stone-200/80">
                  {comment.replies.map((reply) => (
                    <div key={reply.id} className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="relative w-7 h-7 rounded-full overflow-hidden border border-stone-200">
                            <Image
                              src={
                                reply.authorAvatar ||
                                "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=200"
                              }
                              alt={reply.authorName}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          </div>
                          <span className="text-xs font-bold text-stone-900 font-serif">
                            {reply.authorName}
                          </span>
                          <span className="text-[10px] text-stone-400">
                            {reply.createdAt}
                          </span>
                        </div>

                        {isCommentAuthor(reply, user, profile) && (
                          <button
                            type="button"
                            disabled={deletingCommentId === reply.id}
                            onClick={() => handleDeleteComment(reply.id, comment.id)}
                            className="text-stone-400 hover:text-rose-600 disabled:opacity-50 p-0.5"
                            title="Delete reply"
                            aria-label="Delete reply"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <p className="text-xs text-stone-700 pl-9 leading-relaxed">
                        {reply.content}
                      </p>

                      <div className="pl-9 pt-0.5">
                        <button
                          onClick={() => handleUpvote(reply.id, true, comment.id)}
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                            reply.hasUpvoted ? "text-[#D4AF37]" : "text-stone-500 hover:text-stone-800"
                          }`}
                        >
                          <ThumbsUp className={`w-3 h-3 ${reply.hasUpvoted ? "fill-[#D4AF37]" : ""}`} />
                          <span>{reply.upvotesCount}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
