import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import StarRating from "@/components/common/StarRating";
import { fetchReviews, fetchReviewsSummary, submitReview, deleteReview } from "@/lib/api";
import { useAuth } from "@/auth/AuthContext";
import { useT } from "@/i18n/LanguageContext";
import { REVIEWS } from "@/constants/testIds";

export default function ReviewsSection({ productSlug }) {
  const { t } = useT();
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const myReview = reviews.find((r) => r.user_id === user?.user_id);

  const load = async () => {
    if (!productSlug) return;
    try {
      setLoading(true);
      const [list, sum] = await Promise.all([
        fetchReviews(productSlug),
        fetchReviewsSummary(productSlug),
      ]);
      setReviews(list);
      setSummary(sum);
    } catch (e) {
      // silent — reviews are non-critical
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    setRating(0);
    setComment("");
  }, [productSlug]);

  useEffect(() => {
    if (myReview) {
      setRating(myReview.rating);
      setComment(myReview.comment || "");
    }
  }, [myReview?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating < 1) {
      toast.error(t("reviews.pick_rating"));
      return;
    }
    try {
      setSubmitting(true);
      await submitReview({ product_slug: productSlug, rating, comment: comment.trim() });
      toast.success(t("reviews.thanks"));
      load();
    } catch (err) {
      if (err?.response?.status === 401) {
        toast.error(t("reviews.sign_in_required"));
      } else {
        toast.error(t("reviews.submit_failed"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t("reviews.confirm_delete"))) return;
    try {
      await deleteReview(id);
      toast.success(t("reviews.deleted"));
      load();
    } catch (e) {
      toast.error(t("reviews.delete_failed"));
    }
  };

  return (
    <div data-testid={REVIEWS.root} className="mx-auto max-w-[1600px] px-4 md:px-8 py-10 md:py-14 border-t border-white/10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="font-mono text-[10px] tracking-[0.3em] uppercase text-acid mb-2">
            {t("reviews.pre")}
          </p>
          <h2 className="font-display uppercase text-3xl md:text-5xl leading-none tracking-tighter">
            {t("reviews.title")}
          </h2>
        </div>
        {summary && summary.count > 0 && (
          <div className="flex items-center gap-3" data-testid={REVIEWS.summary}>
            <StarRating value={summary.average} size="h-5 w-5" />
            <div className="font-mono text-sm text-white/70">
              {summary.average} · {summary.count} {t("reviews.count_label")}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form */}
        <div className="lg:col-span-1">
          {user ? (
            <form onSubmit={handleSubmit} data-testid={REVIEWS.form} className="border border-white/15 p-5 space-y-4">
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50">
                {myReview ? t("reviews.edit_yours") : t("reviews.leave_yours")}
              </div>
              <StarRating
                value={rating}
                onChange={setRating}
                interactive
                size="h-6 w-6"
                testId={REVIEWS.starInput}
              />
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t("reviews.comment_placeholder")}
                rows={4}
                data-testid={REVIEWS.commentInput}
                className="w-full bg-black border border-white/20 text-white font-mono text-sm px-3 py-2 focus:border-acid focus:outline-none resize-none"
              />
              <button
                type="submit"
                disabled={submitting}
                data-testid={REVIEWS.submitBtn}
                className="w-full bg-acid text-black font-heavy uppercase tracking-widest px-6 py-3 text-sm hover:bg-acid-dim transition-colors disabled:opacity-60 disabled:pointer-events-none"
              >
                {submitting ? "…" : myReview ? t("reviews.update_btn") : t("reviews.submit_btn")}
              </button>
            </form>
          ) : (
            <div className="border border-white/15 p-5 text-center space-y-3">
              <div className="font-mono text-xs text-white/60">{t("reviews.sign_in_prompt")}</div>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 border border-acid text-acid font-mono text-[11px] uppercase tracking-widest px-4 py-2 hover:bg-acid hover:text-black transition-colors"
              >
                {t("auth.sign_in")}
              </Link>
            </div>
          )}
        </div>

        {/* List */}
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="font-mono text-white/50 text-sm">…</div>
          ) : reviews.length === 0 ? (
            <div data-testid={REVIEWS.empty} className="border border-white/15 p-10 text-center font-mono text-white/50">
              {t("reviews.empty")}
            </div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} data-testid={REVIEWS.item(r.id)} className="border border-white/10 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {r.user_picture ? (
                      <img src={r.user_picture} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-white/10 shrink-0 flex items-center justify-center font-mono text-[10px] uppercase">
                        {r.user_name?.[0] || "?"}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-mono text-xs text-white truncate">{r.user_name}</div>
                      <StarRating value={r.rating} size="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="font-mono text-[10px] text-white/40">
                      {new Date(r.created_at).toLocaleDateString()}
                    </div>
                    {(user?.user_id === r.user_id || user?.is_admin) && (
                      <button
                        onClick={() => handleDelete(r.id)}
                        data-testid={REVIEWS.deleteBtn(r.id)}
                        className="p-1.5 border border-white/15 text-white/50 hover:text-destructive hover:border-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
                {r.comment && (
                  <p className="mt-3 font-mono text-sm text-white/80 leading-relaxed whitespace-pre-line">
                    {r.comment}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
