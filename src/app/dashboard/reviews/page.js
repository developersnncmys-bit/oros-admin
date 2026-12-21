"use client";

import { useEffect, useState, useCallback } from "react";
import { Star, Trash2, MessageSquare, Pencil } from "lucide-react";
import { getAllReviews, replyToReview, deleteReview } from "@/api/review.api";
import { formatDate } from "@/utils/format";
import { confirmDialog, alertDialog } from "@/store/useDialogStore";
import Modal from "@/components/ui/Modal";

function StarDisplay({ rating }) {
    return (
        <span className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((s) => (
                <Star
                    key={s}
                    size={13}
                    className={s <= rating ? "fill-amber-400 text-amber-400" : "text-border"}
                />
            ))}
        </span>
    );
}

function ReplyModal({ review, onClose, onSaved }) {
    const [text, setText] = useState(review.adminReply?.text || "");
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErr("");
        setSaving(true);
        try {
            const res = await replyToReview(review._id, text);
            onSaved(res.data);
            onClose();
        } catch (error) {
            setErr(error.message || "Failed to save reply");
        } finally {
            setSaving(false);
        }
    };

    const handleRemove = async () => {
        const confirmed = await confirmDialog({
            title: "Remove reply?",
            description: "This will delete the admin reply from this review.",
            confirmLabel: "Remove",
            tone: "danger",
        });
        if (!confirmed) return;
        setSaving(true);
        try {
            const res = await replyToReview(review._id, "");
            onSaved(res.data);
            onClose();
        } catch (error) {
            setErr(error.message || "Failed to remove reply");
        } finally {
            setSaving(false);
        }
    };

    return (
        <Modal
            title={review.adminReply?.text ? "Edit reply" : "Reply to review"}
            onClose={onClose}
        >
            {/* review context */}
            <div className="mb-4 rounded-xl border border-border bg-bg p-4">
                <div className="mb-1.5 flex items-center gap-2">
                    <span className="font-semibold text-text">{review.userName}</span>
                    <StarDisplay rating={review.rating} />
                    <span className="text-xs text-text-muted">{formatDate(review.createdAt)}</span>
                </div>
                {review.comment && (
                    <p className="text-sm text-text-muted">{review.comment}</p>
                )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="mb-1.5 block text-xs font-semibold text-text-muted uppercase tracking-wide">
                        Your reply
                    </label>
                    <textarea
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        rows={4}
                        maxLength={1000}
                        placeholder="Write a response visible to the customer…"
                        className="w-full resize-none rounded-lg border border-border bg-bg px-4 py-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none"
                    />
                    <p className="mt-1 text-right text-xs text-text-muted">{text.length}/1000</p>
                </div>

                {err && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{err}</p>
                )}

                <div className="flex items-center justify-between gap-3">
                    {review.adminReply?.text && (
                        <button
                            type="button"
                            onClick={handleRemove}
                            disabled={saving}
                            className="text-xs font-semibold text-red-500 hover:underline disabled:opacity-50"
                        >
                            Remove reply
                        </button>
                    )}
                    <button
                        type="submit"
                        disabled={saving || !text.trim()}
                        className="ml-auto rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"
                    >
                        {saving ? "Saving…" : "Save reply"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

export default function ReviewsPage() {
    const [reviews, setReviews] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [replyTarget, setReplyTarget] = useState(null);
    const LIMIT = 20;

    const load = useCallback(async (p = 1) => {
        setIsLoading(true);
        setError("");
        try {
            const res = await getAllReviews({ page: p, limit: LIMIT });
            const { reviews: list = [], total: t = 0 } = res?.data || {};
            setReviews(list);
            setTotal(t);
        } catch (err) {
            setError(err.message || "Failed to load reviews");
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => { load(page); }, [load, page]);

    const handleReplySaved = (updated) => {
        setReviews((prev) =>
            prev.map((r) => (r._id === updated._id ? updated : r))
        );
    };

    const handleDelete = async (review) => {
        const confirmed = await confirmDialog({
            title: "Delete review?",
            description: `Remove the ${review.rating}-star review by "${review.userName}"? This cannot be undone.`,
            confirmLabel: "Delete",
            tone: "danger",
        });
        if (!confirmed) return;

        try {
            await deleteReview(review._id);
            setReviews((prev) => prev.filter((r) => r._id !== review._id));
            setTotal((t) => t - 1);
        } catch (err) {
            alertDialog(err.message || "Failed to delete review");
        }
    };

    const totalPages = Math.max(1, Math.ceil(total / LIMIT));

    return (
        <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-text-muted">
                    {total} review{total !== 1 ? "s" : ""} total
                </p>
            </div>

            {isLoading && (
                <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center text-text-muted">
                    Loading…
                </div>
            )}

            {!isLoading && error && (
                <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center text-red-500">
                    {error}
                </div>
            )}

            {!isLoading && !error && reviews.length === 0 && (
                <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center text-text-muted">
                    No reviews yet
                </div>
            )}

            {!isLoading && !error && reviews.length > 0 && (
                <>
                    {/* Mobile cards */}
                    <div className="space-y-3 md:hidden">
                        {reviews.map((r) => (
                            <div key={r._id} className="rounded-2xl border border-border bg-card p-4">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="truncate font-semibold text-text">
                                            {r.productId?.name || "—"}
                                        </p>
                                        <p className="text-xs text-text-muted">{r.userName}</p>
                                    </div>
                                    <div className="flex shrink-0 gap-1">
                                        <button
                                            onClick={() => setReplyTarget(r)}
                                            className="rounded-lg p-2 text-text-muted hover:bg-bg hover:text-primary"
                                            title={r.adminReply?.text ? "Edit reply" : "Reply"}
                                        >
                                            {r.adminReply?.text ? <Pencil size={15} /> : <MessageSquare size={15} />}
                                        </button>
                                        <button
                                            onClick={() => handleDelete(r)}
                                            className="rounded-lg p-2 text-text-muted hover:bg-red-50 hover:text-red-500"
                                            title="Delete review"
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                </div>
                                <div className="mt-2 flex items-center gap-2">
                                    <StarDisplay rating={r.rating} />
                                    <span className="text-xs text-text-muted">{formatDate(r.createdAt)}</span>
                                </div>
                                {r.comment && (
                                    <p className="mt-2 text-sm text-text-muted">{r.comment}</p>
                                )}
                                {r.adminReply?.text && (
                                    <div className="mt-3 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2">
                                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-primary">
                                            Your reply
                                        </p>
                                        <p className="text-xs text-text">{r.adminReply.text}</p>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden overflow-hidden rounded-2xl border border-border bg-card md:block">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-border text-xs font-bold uppercase tracking-wide text-text-muted">
                                        <th className="px-5 py-3">Product</th>
                                        <th className="px-5 py-3">Reviewer</th>
                                        <th className="px-5 py-3">Rating</th>
                                        <th className="px-5 py-3">Comment</th>
                                        <th className="px-5 py-3">Reply</th>
                                        <th className="px-5 py-3">Date</th>
                                        <th className="px-5 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {reviews.map((r) => (
                                        <tr
                                            key={r._id}
                                            className="border-b border-border last:border-0 hover:bg-bg"
                                        >
                                            <td className="max-w-40 px-5 py-3">
                                                <p className="truncate font-semibold text-text">
                                                    {r.productId?.name || "—"}
                                                </p>
                                            </td>
                                            <td className="px-5 py-3 text-text-muted">
                                                {r.userName}
                                            </td>
                                            <td className="px-5 py-3">
                                                <div className="flex items-center gap-1.5">
                                                    <StarDisplay rating={r.rating} />
                                                    <span className="text-xs font-bold text-text">{r.rating}</span>
                                                </div>
                                            </td>
                                            <td className="max-w-50 px-5 py-3 text-text-muted">
                                                <p className="line-clamp-2">
                                                    {r.comment || <em className="opacity-40">—</em>}
                                                </p>
                                            </td>
                                            <td className="max-w-50 px-5 py-3">
                                                {r.adminReply?.text ? (
                                                    <p className="line-clamp-2 text-xs text-primary">
                                                        {r.adminReply.text}
                                                    </p>
                                                ) : (
                                                    <span className="text-xs text-text-muted opacity-40">—</span>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-3 text-text-muted">
                                                {formatDate(r.createdAt)}
                                            </td>
                                            <td className="px-5 py-3">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => setReplyTarget(r)}
                                                        className="rounded-lg border border-border p-2 text-text-muted hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
                                                        title={r.adminReply?.text ? "Edit reply" : "Reply"}
                                                    >
                                                        {r.adminReply?.text ? <Pencil size={14} /> : <MessageSquare size={14} />}
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(r)}
                                                        className="rounded-lg border border-border p-2 text-text-muted hover:border-red-200 hover:bg-red-50 hover:text-red-500"
                                                        title="Delete review"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="mt-4 flex items-center justify-center gap-2">
                            <button
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                disabled={page === 1}
                                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-text-muted hover:bg-bg disabled:opacity-40"
                            >
                                Prev
                            </button>
                            <span className="text-xs text-text-muted">
                                {page} / {totalPages}
                            </span>
                            <button
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                disabled={page === totalPages}
                                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-text-muted hover:bg-bg disabled:opacity-40"
                            >
                                Next
                            </button>
                        </div>
                    )}
                </>
            )}

            {replyTarget && (
                <ReplyModal
                    review={replyTarget}
                    onClose={() => setReplyTarget(null)}
                    onSaved={handleReplySaved}
                />
            )}
        </div>
    );
}
