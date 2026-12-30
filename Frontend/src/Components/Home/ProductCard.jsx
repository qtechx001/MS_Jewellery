import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { BadgeCheck, CircleCheck, CircleX, Heart, MessageCircle, Star, Weight } from "lucide-react";
import { StoreContext } from "../../PrivateRouter/StoreContext";
import { getProductImageUrl } from "./productDisplay";
import { formatCurrencyRounded } from "../../utils/currency";
import { getProductDiscountPercentage } from "../../utils/productDiscount";

const formatPrice = formatCurrencyRounded;

const ProductCard = ({ product, queryString = "", priority = false, eager = priority }) => {
  const { wishlist, toggleWishlist } = useContext(StoreContext);
  const productId = product.id ?? product.product_id ?? product.productId;
  const productPath = `/product/${productId}${queryString ? `?${queryString}` : ""}`;
  const isFavorite = wishlist.some(
    (item) => String(item.product_id ?? item.productId ?? item.id) === String(productId)
  );
  const mrp = Number(product.mrp || 0);
  const offerPrice = Number(
    product.offer_price ?? product.final_selling_price ?? product.mrp ?? 0
  );
  const discount = getProductDiscountPercentage(product);
  const weight = product.gross_weight != null && product.gross_weight !== ""
    ? `${Number(product.gross_weight)} g`
    : "-";
  const purity = product.purity || "-";
  const rating = Number(product.rating) || 0;
  const totalReviews = Number(product.total_reviews) || 0;
  const inStock = product.is_available
    ?? Number(product.total_stock ?? product.stock ?? 0) > 0;
  const openEnquiry = () => {
    window.dispatchEvent(new CustomEvent("open-product-enquiry", { detail: product }));
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[14px] border border-surface-border bg-surface-card shadow-sm transition-all duration-300 hover:border-brand-blue-light hover:shadow-lg">
      <div className="relative aspect-[1.1/1] shrink-0 overflow-hidden bg-surface-canvas">
        <Link
          to={productPath}
          aria-label={`View ${product.name} details`}
          className="block h-full w-full"
        >
          <img
            src={getProductImageUrl(product)}
            alt={product.name}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className="h-full w-full object-cover"
          />
        </Link>
        <span className="absolute left-2.5 top-2.5 max-w-[70%] truncate rounded-full bg-surface-card px-3 py-1 text-[9px] font-bold uppercase tracking-wide text-brand-blue-dark shadow-sm sm:text-[10px]">
          {product.category || "Jewelry"}
        </span>
        <button
          type="button"
          aria-label={`${isFavorite ? "Remove" : "Add"} ${product.name} ${isFavorite ? "from" : "to"} favorites`}
          aria-pressed={isFavorite}
          onClick={() => toggleWishlist(product)}
          className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-surface-card shadow-sm transition-colors hover:bg-brand-orange-light hover:text-brand-blue-dark sm:h-9 sm:w-9 ${isFavorite ? "text-danger" : "text-brand-blue-dark"}`}
        >
          <Heart size={18} fill={isFavorite ? "currentColor" : "none"} />
        </button>
        <span className="absolute bottom-2.5 right-2.5 mb-2 max-w-[70%] truncate rounded-full bg-brand-orange-light px-2.5 py-1.5 text-[9px] font-semibold text-brand-blue-dark shadow-sm sm:text-[10px]">
          {product.product_code || "—"}
        </span>
      </div>

      <div className="relative z-10 -mt-3 flex min-h-[76px] flex-1 flex-col rounded-t-[14px] bg-surface-card px-3 pb-2.5 pt-2 sm:px-4 sm:pb-3">
        <h3 className="line-clamp-1 font-serif text-[13px] font-semibold leading-5 text-brand-blue-dark transition-colors hover:text-brand-blue sm:text-sm">
          <Link to={productPath} aria-label={`View ${product.name} details`}>
            {product.name}
          </Link>
        </h3>
        <div className="mt-1 flex items-center justify-between gap-2">
          <div
            className="flex min-w-0 items-center gap-1 text-[10px] text-text-muted sm:text-[11px]"
            aria-label={rating > 0 ? `Rated ${rating.toFixed(1)} out of 5` : "No ratings yet"}
          >
            <Star
              size={13}
              className="shrink-0 text-brand-orange"
              fill={rating > 0 ? "currentColor" : "none"}
              aria-hidden="true"
            />
            {rating > 0 ? (
              <>
                <span className="font-semibold text-text-primary">{rating.toFixed(1)}</span>
                {totalReviews > 0 && <span>({totalReviews})</span>}
              </>
            ) : (
              <span>No ratings</span>
            )}
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold leading-none sm:text-[10px] ${
              inStock ? "bg-success/10 text-success" : "bg-danger/10 text-danger"
            }`}
          >
            {inStock
              ? <CircleCheck size={11} aria-hidden="true" />
              : <CircleX size={11} aria-hidden="true" />}
            {inStock ? "In Stock" : "Out of Stock"}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-base font-bold leading-5 text-brand-blue-dark sm:text-lg">
            {formatPrice(offerPrice)}
          </span>
          {mrp > offerPrice && (
            <>
              <span className="text-xs text-text-muted line-through">
                {formatPrice(mrp)}
              </span>
              <span className="rounded-md bg-brand-blue-dark px-2 py-1 text-[10px] font-bold leading-none text-surface-card sm:text-[11px]">
                {discount}% OFF
              </span>
            </>
          )}
        </div>
        <div className="mt-1.5 flex h-7 items-start">
          {product.show_making_charge_note && (
            <p className="line-clamp-2 w-fit rounded-md bg-brand-orange-light/20 px-2 py-1 text-[9px] font-semibold leading-tight text-brand-blue-dark sm:text-[10px]">
              Making charges start from 3% to 5%
            </p>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 border-t border-surface-border bg-surface-canvas px-3 py-2 text-[9px] sm:px-4 sm:text-[10px]">
        <div className="flex min-w-0 items-center gap-2 border-r border-surface-border pr-2">
          <Weight size={16} className="shrink-0 text-brand-orange" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="leading-3 text-text-muted">Weight</dt>
            <dd className="truncate font-semibold leading-4 text-text-primary" title={weight}>
              {weight}
            </dd>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2 pl-2">
          <BadgeCheck size={16} className="shrink-0 text-brand-orange" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="leading-3 text-text-muted">Purity</dt>
            <dd className="truncate font-semibold leading-4 text-text-primary" title={String(purity)}>
              {purity}
            </dd>
          </div>
        </div>
      </dl>
      <div className="border-t border-surface-border px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={openEnquiry}
          className="inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-brand-orange/70 bg-brand-blue-dark px-3 py-2 text-xs font-semibold text-brand-orange-light transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange focus-visible:ring-offset-2"
        >
          <MessageCircle size={15} aria-hidden="true" />
          Enquire Now
        </button>
      </div>
    </article>
  );
};

export default ProductCard;