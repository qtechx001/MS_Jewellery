
import React, { useEffect, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, EffectFade } from "swiper/modules";
import api from "../../api";
import {
  ArrowRight,
  Gem,
  ShieldCheck,
  Truck,
} from "lucide-react";

import "swiper/css";
import "swiper/css/effect-fade";
import { resolveBackendImageUrl } from "./productDisplay";

const DEFAULT_HERO_IMAGE = "/images/Hero/ms_jewel_hero4.jpg";
const DEFAULT_HERO_BANNER = {
  id: "local-default",
  title: "Designed to shine forever",
  subtitle: "Beauty ✦ Heritage ✦ Everyday Luxury",
  description: "Discover jewellery made for every occasion.",
  image: DEFAULT_HERO_IMAGE,
  link: "/#/explore",
  type: "hero",
  active: true,
};

const getBannerImageUrl = (image) => {
  return resolveBackendImageUrl(image);
};

const getHeadingParts = (title) => {
  const words = String(title || "").trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { title: "", highlight: words[0] || "" };
  const splitAt = Math.floor(words.length / 2);
  return {
    title: words.slice(0, splitAt).join(" "),
    highlight: words.slice(splitAt).join(" "),
  };
};

const Hero = () => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [slides, setSlides] = useState([DEFAULT_HERO_BANNER]);
  const [requestedSlides, setRequestedSlides] = useState({ [DEFAULT_HERO_BANNER.id]: true });
  const [loadedSlides, setLoadedSlides] = useState({});
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const fetchBanners = async () => {
      try {
        const response = await api.get("/banners", { signal: controller.signal });
        if (!Array.isArray(response.data)) {
          throw new TypeError("The banners response must be an array");
        }
        const heroBanners = response.data.filter(
          (banner) => banner.type === "hero" && banner.active
        );
        const nextSlides = heroBanners.length > 0 ? heroBanners : [DEFAULT_HERO_BANNER];
        setSlides(nextSlides);
        setRequestedSlides({ [nextSlides[0].id]: true });
        setLoadedSlides({});
        setActiveSlide(0);
      } catch (fetchError) {
        if (!controller.signal.aborted) {
          console.error("Failed to fetch home hero banners:", fetchError);
          setError(true);
        }
      }
    };

    fetchBanners();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (slides.length < 2) return undefined;
    const nextSlide = slides[(activeSlide + 1) % slides.length];
    const timer = window.setTimeout(() => {
      setRequestedSlides((current) => ({ ...current, [nextSlide.id]: true }));
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [activeSlide, slides]);

  const slide = slides[activeSlide] || slides[0];
  const heading = getHeadingParts(slide?.title);

  return (
    <section className="relative w-full overflow-hidden bg-brand-blue-dark text-[var(--surface-card)]">
      <div className="relative isolate h-[450px] w-full sm:h-[500px] lg:h-[600px]">

        {/* Swiper background images */}
        {slides.length > 0 && (
          <Swiper
            modules={[Autoplay, EffectFade]}
            effect="fade"
            slidesPerView={1}
            speed={900}
            loop={slides.length > 1}
            autoplay={slides.length > 1 ? {
              delay: 3500,
              disableOnInteraction: false,
              pauseOnMouseEnter: true,
            } : false}
            pagination={false}
            navigation={false}
            onSlideChange={(swiper) => {
              const nextIndex = swiper.realIndex;
              setActiveSlide(nextIndex);
              const nextSlide = slides[nextIndex];
              if (nextSlide) {
                setRequestedSlides((current) => ({ ...current, [nextSlide.id]: true }));
              }
            }}
            className="!absolute inset-0 h-full w-full"
          >
            {slides.map((item, index) => {
              const isDefaultBanner = item.id === DEFAULT_HERO_BANNER.id;
              const desktopImage = isDefaultBanner
                ? DEFAULT_HERO_IMAGE
                : getBannerImageUrl(item.image);
              const mobileImage = item.mobile_image
                ? getBannerImageUrl(item.mobile_image)
                : "";
              const shouldLoad = Boolean(requestedSlides[item.id]);

              return (
                <SwiperSlide key={item.id} className="h-full w-full">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-cover bg-center"
                    style={{ backgroundImage: `url("${DEFAULT_HERO_IMAGE}")` }}
                  />
                  <picture className="absolute inset-0 block h-full w-full">
                    {shouldLoad && mobileImage && (
                      <source media="(max-width: 639px)" srcSet={mobileImage} />
                    )}
                    <img
                      src={shouldLoad ? desktopImage : undefined}
                      alt=""
                      loading={shouldLoad ? "eager" : "lazy"}
                      fetchPriority={index === activeSlide ? "high" : "auto"}
                      decoding="async"
                      className="h-full w-full object-cover object-[75%_center] transition-opacity duration-300 sm:object-contain sm:object-center"
                      style={{ opacity: loadedSlides[item.id] ? 1 : 0 }}
                      onLoad={() => setLoadedSlides((current) => ({ ...current, [item.id]: true }))}
                      onError={(event) => {
                        if (mobileImage && event.currentTarget.currentSrc !== desktopImage) {
                          event.currentTarget.parentElement
                            ?.querySelector("source")
                            ?.remove();
                          event.currentTarget.src = desktopImage;
                          return;
                        }
                        if (!isDefaultBanner
                          && event.currentTarget.dataset.fallbackApplied !== "true") {
                          event.currentTarget.dataset.fallbackApplied = "true";
                          event.currentTarget.parentElement
                            ?.querySelector("source")
                            ?.remove();
                          event.currentTarget.src = DEFAULT_HERO_IMAGE;
                        }
                      }}
                    />
                  </picture>
                </SwiperSlide>
              );
            })}
          </Swiper>
        )}

        {/* Subtle overlay on the left only */}
        <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-brand-blue-dark/90 via-brand-blue/25 to-transparent sm:bg-gradient-to-r sm:from-brand-blue-dark/70 sm:via-brand-blue/20 sm:to-transparent" />

        {/* Decorative orange border */}
        <div className="pointer-events-none absolute inset-2 z-10 border border-brand-orange/60 sm:inset-3">
          <span className="absolute left-0 top-0 h-8 w-8 border-l-2 border-t-2 border-brand-orange" />
          <span className="absolute right-0 top-0 h-8 w-8 border-r-2 border-t-2 border-brand-orange" />
          <span className="absolute bottom-0 left-0 h-8 w-8 border-b-2 border-l-2 border-brand-orange" />
          <span className="absolute bottom-0 right-0 h-8 w-8 border-b-2 border-r-2 border-brand-orange" />
        </div>

        {/* Hero content */}
        <div className="pointer-events-none absolute inset-0 z-[2] flex items-end px-6 pb-12 sm:items-center sm:px-10 sm:pb-0 md:px-16 lg:px-20 xl:px-24">
          <div className="pointer-events-auto w-full max-w-[560px]">

            {slide ? (
              <>
                <p className="mb-5 hidden flex-wrap items-center gap-x-3 gap-y-2 text-[10px] font-medium uppercase tracking-[0.22em] text-brand-orange sm:flex">
                  {slide.subtitle}
                </p>

                <h1 className="font-serif text-[clamp(2.25rem,9vw,3rem)] leading-[1.04] tracking-[-1px] drop-shadow-lg sm:text-5xl sm:tracking-[-1.5px] md:text-6xl lg:text-[68px]">
                  {heading.title}
                  {heading.title && <br />}
                  <span className="mt-1 inline-block font-semibold italic text-brand-orange">
                    {heading.highlight}
                  </span>
                </h1>

                <p className="mt-5 hidden max-w-[390px] font-serif text-sm leading-6 text-[color-mix(in_srgb,var(--surface-card)_85%,var(--brand-orange-light))] sm:block sm:text-base md:text-lg">
                  {slide.description}
                </p>

                <a
                  href={slide.link || "#collections"}
                  className="group mt-5 inline-flex items-center gap-3 rounded-sm border border-brand-orange bg-brand-orange px-4 py-3 text-xs font-bold text-brand-black shadow-md transition duration-300 hover:-translate-y-1 hover:brightness-110 sm:mt-7 sm:gap-5 sm:px-8 sm:py-3.5 sm:text-sm"
                >
                  Explore Collections
                  <ArrowRight
                    size={17}
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </a>
                {error && (
                  <p className="mt-3 text-xs text-[var(--surface-card)]" role="alert">
                    Showing the default banner because live banners could not be loaded.
                  </p>
                )}
              </>
            ) : error ? (
              <p className="text-sm text-[var(--surface-card)]" role="alert">
                Hero banners could not be loaded.
              </p>
            ) : null}

            {/* Trust indicators */}
            <div className="mt-8 hidden max-w-[490px] flex-wrap gap-x-7 gap-y-4 sm:flex">
              <div className="flex items-center gap-2.5">
                <Gem className="h-8 w-8 shrink-0 rounded-full border border-brand-orange p-1.5 text-brand-orange sm:h-9 sm:w-9 sm:p-2" />
                <span className="text-[9px] leading-4 text-[var(--surface-card)] sm:text-[11px]">
                  100%
                  <br />
                  BIS Hallmarked
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-8 w-8 shrink-0 rounded-full border border-brand-orange p-1.5 text-brand-orange sm:h-9 sm:w-9 sm:p-2" />
                <span className="text-[9px] leading-4 text-[var(--surface-card)] sm:text-[11px]">
                  Trusted
                  <br />
                  Since Generations
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <Truck className="h-8 w-8 shrink-0 rounded-full border border-brand-orange p-1.5 text-brand-orange sm:h-9 sm:w-9 sm:p-2" />
                <span className="text-[9px] leading-4 text-[var(--surface-card)] sm:text-[11px]">
                  Secure & Insured
                  <br />
                  Delivery
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Decorative tagline */}
        <div className="pointer-events-none absolute bottom-8 right-12 z-[2] hidden font-serif text-sm italic leading-5 text-brand-orange drop-shadow-md lg:block">
          Where
          <br />
          Tradition
          <br />
          Shines Forever
          <div className="mt-2 h-px w-16 bg-brand-orange" />
          <div className="mt-1 text-right text-brand-orange">✦</div>
        </div>

      </div>
    </section>
  );
};

export default Hero;
