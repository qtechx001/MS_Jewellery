import React, { useEffect, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay } from "swiper/modules";
import { FaStar, FaQuoteLeft } from "react-icons/fa";
import api from "../../api";
import PageContainer from "../CommenComponents/PageContainer";
import { resolveBackendImageUrl } from "./productDisplay";

import "swiper/css";

const StarRow = ({ rating }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((s) => (
      <FaStar
        key={s}
        size={13}
        className={s <= rating ? "text-brand-orange" : "text-surface-border"}
      />
    ))}
  </div>
);

/** Returns initials for the avatar fallback */
const initials = (name = "") =>
  name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

const ReviewCard = ({ review }) => (
  <div className="flex h-full w-full flex-col rounded-2xl border border-brand-orange/20 bg-surface-card p-5 shadow-sm">

    {/* ── Top: Reviewer info + stars ── */}
    <div className="flex items-center gap-3">
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-surface-card"
        style={{ background: "linear-gradient(135deg, var(--brand-blue), var(--brand-blue-dark))" }}
      >
        {initials(review.user_name)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-text-primary">{review.user_name}</p>
        {review.product_name && (
          <p className="truncate text-[11px] text-text-muted">{review.product_name}</p>
        )}
      </div>
    </div>

    {/* Stars */}
    <div className="mt-2">
      <StarRow rating={review.rating} />
    </div>

    {/* Brand divider */}
    <div
      className="my-3 h-px w-full shrink-0"
      style={{ background: "linear-gradient(90deg, transparent, var(--brand-orange) 40%, var(--brand-orange) 60%, transparent)" }}
    />

    {/* ── Middle: Quote + Comment ── */}
    <FaQuoteLeft size={16} className="mb-2 shrink-0 text-brand-orange" />
    <p className="flex-1 text-sm leading-relaxed text-text-muted line-clamp-4 italic">
      {review.comment}
    </p>

    {/* ── Bottom: thumbnail + admin reply ── */}
    {(review.review_image || review.admin_reply) && (
      <div className="mt-4 space-y-2">
        {review.review_image && (
          <div className="flex items-center gap-3">
            <div
              className="overflow-hidden rounded-lg shrink-0"
              style={{ width: "56px", height: "56px", background: "var(--surface-canvas)" }}
            >
              <img
                src={resolveBackendImageUrl(review.review_image)}
                alt="Review"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain"
              />
            </div>
            <p className="text-[11px] text-text-muted italic line-clamp-2">
              {review.product_name || "Product"}
            </p>
          </div>
        )}

        {review.admin_reply && (
          <div
            className="rounded-xl p-3 text-xs leading-snug text-text-muted italic"
            style={{ background: "color-mix(in srgb, var(--brand-blue) 6%, transparent)", borderLeft: "3px solid var(--brand-blue)" }}
          >
            <span className="font-bold not-italic text-brand-blue">MS Jewellery: </span>
            {review.admin_reply}
          </div>
        )}
      </div>
    )}
  </div>
);

const ReviewsSection = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    api
      .get("/reviews/public", { params: { limit: 20 }, signal: controller.signal })
      .then(({ data }) => {
        setReviews(Array.isArray(data?.reviews) ? data.reviews : []);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch reviews:", err);
          setError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  // Don't render the section at all if no reviews (and not loading)
  if (!loading && (error || reviews.length === 0)) return null;

  return (
    <section className="w-full bg-surface-canvas py-10">
      <PageContainer>
        {/* Section header */}
        <div className="mb-7 flex flex-col items-start text-left">
          <span className="mb-1 text-[9px] font-bold uppercase tracking-[0.3em] text-brand-orange-light">
            Trusted by Customers
          </span>
          <h2 className="font-serif text-2xl font-bold tracking-wide text-brand-blue-dark sm:text-3xl">
            What Our Customers Say
          </h2>
          {/* Brand ornament divider */}
          <div className="mt-2 flex items-center justify-start gap-3" aria-hidden="true">
            <span className="h-px w-12 bg-gradient-to-r from-transparent to-brand-orange" />
            <span className="h-1.5 w-1.5 rotate-45 bg-brand-orange" />
            <span className="h-px w-12 bg-gradient-to-l from-transparent to-brand-orange" />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <div
              className="h-9 w-9 animate-spin rounded-full border-[3px]"
              style={{ borderColor: "var(--brand-blue)", borderTopColor: "transparent" }}
            />
          </div>
        ) : (
          <Swiper
            modules={[Autoplay]}
            loop={reviews.length > 4}
            autoplay={
              reviews.length > 4
                ? { delay: 3000, disableOnInteraction: false, pauseOnMouseEnter: true }
                : false
            }
            speed={700}
            slidesPerView={1}
            spaceBetween={16}
            breakpoints={{
              640:  { slidesPerView: 2 },
              1024: { slidesPerView: 3 },
              1280: { slidesPerView: 4 },
            }}
            grabCursor
            centeredSlides={reviews.length === 1}
            className="!pb-2"
            style={{ alignItems: "stretch" }}
          >
            {reviews.map((review) => (
              <SwiperSlide key={review.id} style={{ height: "auto", display: "flex" }}>
                <ReviewCard review={review} />
              </SwiperSlide>
            ))}
          </Swiper>
        )}
      </PageContainer>
    </section>
  );
};

export default ReviewsSection;
