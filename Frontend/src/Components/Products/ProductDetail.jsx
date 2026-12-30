import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  FaArrowLeft,
  FaArrowRight,
  FaCheckCircle,
  FaGem,
  FaHeart,
  FaPlayCircle,
  FaShoppingBag,
  FaStar
} from "react-icons/fa";
import { StoreContext } from "../../PrivateRouter/StoreContext";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";
import api from "../../api";
import { getProductDiscountPercentage } from "../../utils/productDiscount";
import { SHOP_LOCALITY } from "../../utils/shopContact";
import { Autoplay } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import ProductCard from "../Home/ProductCard";
import MetalProducts from "./MetalProducts";
import CategoryProducts from "./CategoryProducts";
import { formatCurrency } from "../../utils/currency";
import { updatePageMetadata } from "../../utils/seoMetadata";

const backendUrl = (
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, "") ||
  "http://localhost:5000"
).replace(/\/$/, "");

const parseArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const mediaPath = (media) => {
  if (typeof media === "string") return media;
  return media?.url || media?.path || media?.src || "";
};

const assetUrl = (path) => {
  if (!path || typeof path !== "string") return "";
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${backendUrl}${path.startsWith("/") ? path : `/${path}`}`;
};

const money = formatCurrency;

const displayValue = (value) => {
  if (value == null || value === "") return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(displayValue).filter(Boolean).join(", ");
  if (typeof value === "object") return Object.entries(value)
    .map(([key, item]) => `${key}: ${displayValue(item)}`)
    .filter(Boolean)
    .join(" · ");
  return String(value);
};

const DetailGroup = ({ title, entries }) => {
  const visibleEntries = entries.filter(([, value]) => displayValue(value));
  if (!visibleEntries.length) return null;

  return (
    <section className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-sm">
      <h2 className="border-b border-surface-border bg-brand-blue-dark px-5 py-4 font-serif text-lg font-bold text-brand-orange-light">
        {title}
      </h2>
      <dl className="flex-1 divide-y divide-surface-border px-5">
        {visibleEntries.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4 py-3">
            <dt className="text-xs text-text-muted">{label}</dt>
            <dd className="break-words text-sm font-semibold text-text-primary">{displayValue(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

const tabs = [
  ["information", "Information"],
  ["pricing", "Pricing & Stock"],
  ["images", "Images"],
  ["variants", "Variants"],
  ["specifications", "Specifications"],
  ["additional", "Additional Details"],
  ["reviews", "Reviews"]
];

const ProductDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { wishlist, toggleWishlist, addToCart } = useContext(StoreContext);
  const [product, setProduct] = useState(null);
  const [loadedProductId, setLoadedProductId] = useState(null);
  const [error, setError] = useState("");
  const [activeImage, setActiveImage] = useState(0);
  const [activeVariantIndex, setActiveVariantIndex] = useState(0);
  const [activeTab, setActiveTab] = useState("information");
  const [zoom, setZoom] = useState(2.5);
  const [imagePointer, setImagePointer] = useState({ x: 0.5, y: 0.5 });
  const [isImageHovered, setIsImageHovered] = useState(false);
  const imageViewportRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    api.get(`/products/${id}`, { signal: controller.signal })
      .then(({ data }) => {
        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new TypeError("Product details response is invalid");
        }
        if (data.status && data.status !== "Active") {
          setProduct(null);
          setError("This product is currently unavailable.");
          return;
        }
        setProduct(data);
        setActiveImage(0);
        setActiveVariantIndex(0);
        setActiveTab("information");
        setError("");
      })
      .catch((fetchError) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load product details:", fetchError);
        setProduct(null);
        setError(fetchError.response?.data?.message || "Product details could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedProductId(id);
      });

    return () => controller.abort();
  }, [id]);

  const variants = useMemo(() => parseArray(product?.variants), [product]);
  const currentVariant = variants[activeVariantIndex] || null;
  const availableVariantSizes = [
    ...new Set([
      ...parseArray(currentVariant?.selectedSizes),
      ...parseArray(currentVariant?.available_sizes),
      ...parseArray(product?.available_sizes)
    ])
  ];
  const images = useMemo(() => {
    if (!product) return [];
    const variantImages = variants.flatMap((variant) => parseArray(variant.images));
    const imagePaths = [
      ...parseArray(product.images),
      ...variantImages
    ].map(mediaPath).filter(Boolean);
    return [...new Set(imagePaths)];
  }, [product, variants]);

  const selectedImage = images[activeImage] || images[0];
  const updateImagePointer = (event) => {
    if (event.pointerType === "touch" || !imageViewportRef.current) return;
    const bounds = imageViewportRef.current.getBoundingClientRect();
    setImagePointer({
      x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
    });
  };
  const lensSize = 0.34;
  const lensPosition = (point) => `${Math.max(0, Math.min(1 - lensSize, point - lensSize / 2)) * 100}%`;
  const lensBackgroundPosition = (point) => {
    const cropStart = Math.max(0, Math.min(1 - lensSize / zoom, point - lensSize / (2 * zoom)));
    return `${(cropStart * zoom / (zoom - lensSize)) * 100}%`;
  };
  const loading = loadedProductId !== id;

  useEffect(() => {
    if (loading) {
      updatePageMetadata({
        title: `Jewellery Product | MS Jewellery ${SHOP_LOCALITY}`,
        description: `Explore jewellery from MS Jewellery in ${SHOP_LOCALITY}, Tamil Nadu.`,
      });
      return;
    }

    if (!product) {
      updatePageMetadata({
        title: `Product Unavailable | MS Jewellery ${SHOP_LOCALITY}`,
        description: `This jewellery product is currently unavailable from MS Jewellery in ${SHOP_LOCALITY}.`,
        robots: "noindex,follow",
      });
      return;
    }

    const productDescription = (product.description || product.full_description || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const description = productDescription
      ? `${productDescription.slice(0, 125).trim()} — Shop at MS Jewellery, Tirupattur.`
      : `Explore ${product.name} at MS Jewellery in Tirupattur, Tamil Nadu.`;

    updatePageMetadata({
      title: `${product.name} | MS Jewellery ${SHOP_LOCALITY}`,
      description: description.slice(0, 160),
      image: selectedImage ? assetUrl(selectedImage) : undefined,
      type: "product",
    });
  }, [id, loading, product, selectedImage]);

  if (loading) {
    return (
      <main className="bg-surface-canvas" role="status">
        <PageHeader title="Product Details" breadcrumbs={["Explore"]} />
        <PageContainer className="py-20 text-center text-sm font-semibold text-text-muted">
          Loading product details...
        </PageContainer>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="bg-surface-canvas">
        <PageHeader title="Product Details" breadcrumbs={["Explore"]} />
        <PageContainer className="py-20 text-center">
          <div className="mx-auto max-w-2xl rounded-3xl border border-surface-border bg-surface-card p-8 shadow-sm">
            <FaGem className="mx-auto text-3xl text-brand-orange" />
            <h1 className="mt-4 font-serif text-2xl font-bold text-brand-blue-dark">Product unavailable</h1>
            <p className="mt-2 text-sm text-text-muted" role="alert">{error || "This product could not be found."}</p>
            <Link to="/explore" className="mt-6 inline-flex items-center gap-2 rounded-lg border border-brand-orange/70 bg-brand-blue-dark px-5 py-3 text-sm font-semibold text-brand-orange-light transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark">
              <FaArrowLeft /> Continue shopping
            </Link>
          </div>
        </PageContainer>
      </main>
    );
  }

  const offerPrice = Number(product.offer_price ?? product.final_selling_price ?? product.mrp ?? 0);
  const mrp = Number(product.mrp || 0);
  const discount = getProductDiscountPercentage(product);
  const highlights = parseArray(product.highlights);
  const specs = parseArray(product.specifications);
  const sizeGuide = assetUrl(product.size_guide_chart);
  const certificate = assetUrl(product.certificate);
  const video = assetUrl(product.video);
  const productId = product.id ?? product.product_id ?? id;
  const isFavorite = wishlist.some(
    (item) => String(item.product_id ?? item.productId ?? item.id) === String(productId)
  );
  const selectedVariantStock = currentVariant?.total_stock
    ?? currentVariant?.stock;
  const inStock = currentVariant?.is_available
    ?? product.is_available
    ?? Number(selectedVariantStock ?? product.total_stock ?? 0) > 0;
  const productDetails = [
    ["Product code", product.product_code],
    ["Brand", product.brand],
    ["Category", product.category],
    ["Subcategory", product.subcategory],
    ["Product type", product.product_type],
    ["Metal", product.metal_type],
    ["Purity", product.purity],
  ];
  const materialDetails = [
    ["Gross weight", product.gross_weight != null ? `${product.gross_weight} g` : ""],
    ["Net gold weight", product.net_gold_weight != null ? `${product.net_gold_weight} g` : ""],
    ["Stone weight", product.stone_weight != null ? `${product.stone_weight} g` : ""],
    ["Stone type", product.stone_type],
    ["Gold rate / gram", product.gold_rate_per_gram != null ? money(product.gold_rate_per_gram) : ""],
    ["HUID", product.huid],
    ["Material", product.material],
    ["Artisan work", product.work_type],
  ];
  const sizeDetails = [
    ["Product size", product.product_size],
    ["Available sizes", availableVariantSizes],
    ["Length", product.length],
    ["Width", product.width],
    ["Height", product.height],
    ["Ring size", product.ring_size],
    ["Bangle size", product.bangle_size],
    ["Chain length", product.chain_length],
    ["Age", product.age],
    ["Sleeve type", product.sleeve_type],
    ["Neck type", product.neck_type],
    ["Fit type", product.fit_type],
    ["Jewelry length", product.saree_length],
  ];
  const pricingDetails = [
    ["Offer", product.offer != null ? `${product.offer}%` : ""],
    ["Discount", discount ? `${discount}%` : ""],
    ["GST", product.gst_rate != null ? `${product.gst_rate}%` : ""],
    ["Making charge", Number(product.making_charge) > 0
      ? String(product.making_charge_type).toLowerCase() === "percentage"
        ? `${product.making_charge}%`
        : money(product.making_charge)
      : ""],
    ["Wastage", Number(product.wastage) > 0
      ? String(product.wastage_type).toLowerCase() === "percentage"
        ? `${product.wastage}%`
        : `${product.wastage} g`
      : ""],
    ["Price includes GST", product.price_includes_gst],
  ];
  const additionalDetails = [
    ["Care instructions", product.care_instructions],
    ["Wash care", product.wash_care],
    ["Warranty", product.warranty],
    ["Certificate", product.certificate ? "Available" : ""]
  ];
  const specsEntries = specs.map((item, index) => (
    Array.isArray(item) ? item : [`Specification ${index + 1}`, item]
  ));
  const quickFacts = [
    ["Metal", product.metal_type],
    ["Purity", product.purity],
    ["Weight", product.gross_weight != null ? `${product.gross_weight} g` : ""],
    ["Collection", product.category],
    ["Product type", product.product_type],
  ].filter(([, value]) => displayValue(value));

  return (
    <main className="min-h-screen bg-surface-canvas">
      <PageHeader title={product.name || "Product Details"} breadcrumbs={["Explore"]} />
      <PageContainer className="py-6">
        {/* <div className="mb-4 flex justify-end">
          <Link to={searchParams.toString() ? `/explore?${searchParams.toString()}` : "/explore"} className="inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface-card px-4 py-2 text-xs font-semibold text-brand-blue-dark shadow-sm transition hover:border-brand-orange hover:bg-brand-orange-light/20">
            <FaArrowLeft /> Back to Products
          </Link>
        </div> */}

        <div className={`mt-4 grid gap-4 ${images.length > 1 ? "lg:grid-cols-[minmax(0,calc(50%_+_2.6875rem))_minmax(0,calc(50%_-_3.6875rem))]" : "lg:grid-cols-2"}`}>
          <section className="min-w-0 rounded-2xl border border-surface-border bg-surface-card p-2.5 shadow-sm sm:p-3">
            <div className="flex min-w-0 flex-col-reverse gap-2 sm:flex-row sm:items-start sm:gap-3">
              {images.length > 1 && (
                <div className="flex w-full shrink-0 flex-row gap-2 overflow-x-auto pb-1 sm:max-h-[min(42vw,560px)] sm:w-16 sm:flex-col sm:overflow-x-hidden sm:overflow-y-auto sm:pb-0">
                  {images.slice(0, 5).map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setActiveImage(index)}
                      aria-label={`View product image ${index + 1}`}
                      aria-pressed={activeImage === index}
                      className={`aspect-square w-12 shrink-0 overflow-hidden rounded-lg border-2 bg-surface-card transition sm:w-full ${activeImage === index ? "border-brand-orange" : "border-transparent hover:border-brand-blue-light"}`}
                    >
                      <img src={assetUrl(image)} alt="" className="h-full w-full object-cover" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
              <div
                ref={imageViewportRef}
                onPointerEnter={(event) => {
                  if (event.pointerType !== "touch") setIsImageHovered(true);
                }}
                onPointerMove={updateImagePointer}
                onPointerLeave={() => setIsImageHovered(false)}
                className="relative aspect-square min-w-0 flex-1 overflow-hidden rounded-xl bg-surface-canvas"
              >
              {images.length ? (
                <img
                  src={assetUrl(selectedImage)}
                  alt={product.name}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="text-center text-sm text-text-muted">
                  <FaGem className="mx-auto mb-3 text-4xl text-brand-orange" />
                  Product image unavailable
                </div>
              )}
              {selectedImage && (
                <>
                  <div className="absolute right-2 top-2 z-20 flex items-center gap-0.5 rounded-full border border-surface-border bg-surface-card/95 p-0.5 text-sm font-semibold text-brand-blue-dark shadow-md sm:right-3 sm:top-3 sm:gap-1 sm:p-1">
                    <button
                      type="button"
                      onClick={() => setZoom((current) => Math.max(1, current - 0.5))}
                      disabled={zoom <= 1}
                      aria-label="Decrease image zoom"
                      className="grid h-7 w-7 place-items-center rounded-full transition hover:bg-brand-orange-light/25 disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:w-8"
                    >
                      <span aria-hidden="true">−</span>
                    </button>
                    <span className="min-w-8 text-center text-xs sm:min-w-10">{zoom}x</span>
                    <button
                      type="button"
                      onClick={() => setZoom((current) => Math.min(4, current + 0.5))}
                      disabled={zoom >= 4}
                      aria-label="Increase image zoom"
                      className="grid h-7 w-7 place-items-center rounded-full transition hover:bg-brand-orange-light/25 disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:w-8"
                    >
                      <span aria-hidden="true">+</span>
                    </button>
                  </div>
                  {isImageHovered && zoom > 1 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute z-10 hidden aspect-square w-[34%] overflow-hidden rounded-xl border-2 border-brand-orange-light shadow-lg md:block"
                      style={{
                        left: lensPosition(imagePointer.x),
                        top: lensPosition(imagePointer.y),
                        backgroundImage: `url("${assetUrl(selectedImage)}")`,
                        backgroundRepeat: "no-repeat",
                        backgroundSize: `${(zoom / lensSize) * 100}% ${(zoom / lensSize) * 100}%`,
                        backgroundPosition: `${lensBackgroundPosition(imagePointer.x)} ${lensBackgroundPosition(imagePointer.y)}`
                      }}
                    />
                  )}
                </>
              )}
              {(product.best_seller || product.featured) && (
                <span className="absolute left-2 top-2 rounded-full bg-brand-orange-light px-2.5 py-1 text-[11px] font-bold text-brand-blue-dark sm:left-3 sm:top-3 sm:px-3 sm:py-1.5 sm:text-xs">
                  {product.best_seller ? "Bestseller" : "Featured"}
                </span>
              )}
              </div>
              </div>
          </section>

          <section className="flex min-w-0 flex-col rounded-2xl border border-surface-border bg-surface-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-md bg-brand-blue-dark/5 px-2 py-1 text-[11px] font-semibold text-brand-blue-dark">PRODUCT ID: #{product.product_code || product.id}</span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${inStock ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"}`}>
                <span className="h-2 w-2 rounded-full bg-current" />{inStock ? "In Stock" : "Out of Stock"}
              </span>
            </div>
            <h1 className="mt-3 font-serif text-2xl font-bold leading-tight text-brand-blue-dark sm:text-3xl">{product.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
              {Number(product.rating) > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold text-text-primary">
                  <FaStar className="text-brand-orange" /> {Number(product.rating).toFixed(1)}
                  {Number(product.total_reviews) > 0 && <span>({product.total_reviews} reviews)</span>}
                </span>
              ) : <span className="text-text-muted">No ratings yet</span>}
              {product.total_stock != null && <span>{Number(product.total_stock)} available</span>}
            </div>

            {(product.description || product.full_description) && (
              <p className="mt-3 line-clamp-3 text-justify text-sm leading-6 text-text-primary">{product.description || product.full_description}</p>
            )}

            <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl font-extrabold text-brand-blue-dark sm:text-4xl">{money(product.final_selling_price ?? offerPrice)}</span>
              {mrp > offerPrice && <span className="text-sm text-text-muted line-through">{money(mrp)}</span>}
              {discount > 0 && <span className="rounded-full bg-brand-orange-light/25 px-3 py-1 text-xs font-bold text-brand-orange-dark">{discount}% OFF</span>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
              {product.purity && <span>{product.metal_type || "Gold"} ({product.purity})</span>}
              {product.gross_weight != null && <><span>|</span><span>Weight: {product.gross_weight} g</span></>}
            </div>
            <p className="mt-1 text-xs text-text-muted">Inclusive of applicable taxes</p>
            {product.show_making_charge_note && (
              <p className="mt-2 text-sm font-semibold text-brand-orange-dark">
                Making charges start from 3% to 5%.
              </p>
            )}

            {variants.length > 0 && (
              <div className="mt-4 space-y-4">
                {variants.some((variant) => variant.colorName || variant.color) && (
                  <fieldset>
                    <legend className="mb-2 text-xs font-semibold text-brand-blue-dark">Choose option</legend>
                    <div className="flex flex-wrap gap-2">
                      {variants.map((variant, index) => (
                        <button
                          key={`${variant.colorName || variant.color || index}`}
                          type="button"
                          onClick={() => {
                            setActiveVariantIndex(index);
                            setActiveImage(0);
                          }}
                          aria-pressed={activeVariantIndex === index}
                          className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${activeVariantIndex === index ? "border-brand-orange bg-brand-blue-dark text-brand-orange-light" : "border-surface-border text-text-primary hover:border-brand-orange hover:bg-brand-orange-light/20"}`}
                        >
                          {variant.colorName || variant.color || `Option ${index + 1}`}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
              </div>
            )}

            {availableVariantSizes.length > 0 && (
              <p className="mt-4 text-sm text-text-primary">
                <span className="font-semibold">Available sizes:</span>{" "}
                {availableVariantSizes.map(displayValue).join(", ")}
              </p>
            )}

            <div className="mt-5">
              {/* <button type="button" disabled={!inStock} onClick={() => addToCart(product, currentVariant, "")} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#174a3f] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#10382f] disabled:cursor-not-allowed disabled:bg-slate-300">
                <FaShoppingBag /> {inStock ? "Add to Cart" : "Out of Stock"}
              </button> */}
              <button
                type="button"
                onClick={() => toggleWishlist(product, currentVariant, "")}
                aria-label={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
                aria-pressed={isFavorite}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange ${isFavorite ? "border-rose-200 bg-rose-50 text-rose-700" : "border-brand-orange/70 bg-brand-blue-dark text-brand-orange-light hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark"}`}
              >
                <FaHeart /> {isFavorite ? "Saved to Wishlist" : "Add to Wishlist"}
              </button>
            </div>

            {highlights.length > 0 && (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {highlights.map((highlight, index) => (
                  <li key={`${displayValue(highlight)}-${index}`} className="flex items-start gap-2 text-xs text-text-primary">
                    <FaCheckCircle className="mt-0.5 shrink-0 text-brand-orange" />
                    <span>{displayValue(highlight)}</span>
                  </li>
                ))}
              </ul>
            )}

            {quickFacts.length > 0 && (
              <section className="mt-5 rounded-xl border border-surface-border bg-surface-canvas p-3.5 sm:p-4" aria-label="Product at a glance">
                <h2 className="font-serif text-base font-bold text-brand-blue-dark">Product at a glance</h2>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                  {quickFacts.map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-[10px] font-medium uppercase tracking-wide text-text-muted">{label}</dt>
                      <dd className="mt-0.5 break-words text-xs font-semibold text-text-primary">{displayValue(value)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </section>
        </div>

        <nav aria-label="Product details sections" className="hide-scrollbar mt-4 overflow-x-auto rounded-xl border border-surface-border bg-surface-card shadow-sm">
          <div className="flex min-w-max">
            {tabs.map(([tabId, label]) => (
              <button key={tabId} type="button" onClick={() => setActiveTab(tabId)} aria-current={activeTab === tabId ? "page" : undefined} className={`border-b-2 px-4 py-3.5 text-xs font-semibold transition sm:px-5 ${activeTab === tabId ? "border-brand-orange bg-brand-blue-dark text-brand-orange-light" : "border-transparent text-text-muted hover:bg-brand-orange-light/15 hover:text-brand-blue-dark"}`}>
                {label}
              </button>
            ))}
          </div>
        </nav>

        <div className="mt-3">
          {activeTab === "information" && (
            <div className="grid auto-rows-fr items-stretch gap-3 lg:grid-cols-[1.35fr_0.9fr_0.9fr]">
              <DetailGroup title="Basic Information" entries={productDetails} />
              <DetailGroup title="Pricing Information" entries={[
                ["Gold Rate", product.gold_rate_per_gram != null ? `${money(product.gold_rate_per_gram)} / g` : ""],
                ["Product Weight", product.gross_weight != null ? `${product.gross_weight} g` : ""],
                ["Gold Amount", product.net_gold_weight != null && product.gold_rate_per_gram != null
                  ? money(Number(product.net_gold_weight) * Number(product.gold_rate_per_gram))
                  : ""],
                ["Making Charges", pricingDetails.find(([label]) => label === "Making charge")?.[1]],
                ["Wastage", pricingDetails.find(([label]) => label === "Wastage")?.[1]],
                ["Offer Price", money(offerPrice)],
                ["Discount", discount ? `${discount}%` : ""],
                ["Final Price", money(product.final_selling_price ?? offerPrice)]
              ]} />
              <DetailGroup title="Additional Details" entries={[
                ["Brand", product.brand],
                ["Collection", product.category],
                ["Product Type", product.product_type],
                ["Metal", product.metal_type],
                ["Purity", product.purity],
                ["Care", product.care_instructions]
              ]} />
            </div>
          )}

          {activeTab === "pricing" && (
            <div className="grid auto-rows-fr items-stretch gap-3 lg:grid-cols-2">
              <DetailGroup title="Pricing & Charges" entries={pricingDetails} />
              <DetailGroup title="Stock Information" entries={[
                ["Stock Status", inStock ? "In Stock" : "Out of Stock"],
                ["Available Quantity", product.total_stock],
                ["Selected Option Stock", selectedVariantStock],
                ["SKU", product.product_code],
                ["Price Includes GST", product.price_includes_gst]
              ]} />
            </div>
          )}

          {activeTab === "images" && (
            <section className="flex h-full flex-col rounded-xl border border-surface-border bg-surface-card p-4 shadow-sm">
              <h2 className="mb-4 font-serif text-lg font-bold text-brand-blue-dark">Product Images</h2>
              {images.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {images.map((image, index) => (
                    <button key={`${image}-${index}`} type="button" onClick={() => { setActiveImage(index); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="aspect-square overflow-hidden rounded-lg border border-surface-border bg-surface-canvas">
                      <img src={assetUrl(image)} alt={`${product.name} image ${index + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              ) : <p className="text-sm text-text-muted">Product images are not available.</p>}
            </section>
          )}

          {activeTab === "variants" && (
            <div className="grid auto-rows-fr items-stretch gap-3 lg:grid-cols-2">
              <DetailGroup title="Material & Measurements" entries={materialDetails} />
              <DetailGroup title="Available Options" entries={[
                ["Available colors", [...new Set(variants.map((variant) => variant.colorName || variant.color).filter(Boolean))]],
                ["Available sizes", [...new Set(variants.flatMap((variant) => [
                  ...parseArray(variant.selectedSizes),
                  ...parseArray(variant.available_sizes)
                ]))]],
                ["Selected color", currentVariant?.colorName || currentVariant?.color]
              ]} />
            </div>
          )}

          {activeTab === "specifications" && (
            <div className="grid auto-rows-fr items-stretch gap-3 lg:grid-cols-2">
              <DetailGroup title="Sizes & Measurements" entries={sizeDetails} />
              <DetailGroup title="Specifications" entries={specsEntries} />
            </div>
          )}

          {activeTab === "additional" && (
            <div className="grid auto-rows-fr items-stretch gap-3 lg:grid-cols-2">
              <DetailGroup title="Additional Details" entries={additionalDetails} />
              <DetailGroup title="Description" entries={[
                ["Description", product.description],
                ["Full description", product.full_description],
                ["Highlights", highlights]
              ]} />
              {(sizeGuide || certificate) && (
                <section className="flex h-full flex-col rounded-xl border border-surface-border bg-surface-card p-4 shadow-sm">
                  <h2 className="mb-3 font-serif text-lg font-bold text-brand-blue-dark">Product Documents</h2>
                  <div className="flex flex-wrap gap-3">
                    {sizeGuide && <a href={sizeGuide} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand-blue-dark hover:text-brand-orange-dark hover:underline">View size guide</a>}
                    {certificate && <a href={certificate} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand-blue-dark hover:text-brand-orange-dark hover:underline">View certificate</a>}
                  </div>
                </section>
              )}
              {video && (
                <section className="rounded-xl border border-surface-border bg-surface-card p-4 shadow-sm">
                  <h2 className="mb-3 flex items-center gap-2 font-serif text-lg font-bold text-brand-blue-dark"><FaPlayCircle className="text-brand-orange" /> Product Video</h2>
                  <video src={video} controls preload="metadata" className="max-h-96 w-full rounded-xl bg-black" />
                </section>
              )}
            </div>
          )}

          {activeTab === "reviews" && (
            <DetailGroup title="Customer Reviews" entries={[
              ["Average Rating", Number(product.rating) > 0 ? `${Number(product.rating).toFixed(1)} / 5` : "No ratings yet"],
              ["Total Reviews", product.total_reviews ?? 0]
            ]} />
          )}
        </div>
      </PageContainer>

      {/* Metal Products — same metal type (e.g. Gold) */}
      <MetalProducts
        currentProductId={productId}
        metalType={product.metal_type}
      />

      {/* Category Products — same category (e.g. Chain) */}
      <CategoryProducts
        currentProductId={productId}
        category={product.category}
      />
    </main>
  );
};

export default ProductDetail;
