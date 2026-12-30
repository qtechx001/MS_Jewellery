import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  Gem,
  Heart,
  ShieldCheck,
  Sparkles,
  Store,
  Clock3,
  Handshake,
  TrendingUp,
} from "lucide-react";
import PageContainer from "../CommenComponents/PageContainer";
import PageHeader from "../CommenComponents/PageHeader";

export default function AboutPage() {
  return (
    <main className="bg-[var(--surface-canvas)]">
      <PageHeader title="About Us" />

      <section className="border-b border-[var(--surface-border)] bg-[var(--surface-card)]">
        <PageContainer>
          <div className="grid grid-cols-2 divide-y divide-[var(--surface-border)] py-2 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {[
              { icon: Gem, value: "Since 2006", label: "Celebrating a Legacy of Trust" },
              { icon: Sparkles, value: "Exquisite Designs", label: "Jewellery for Every Beautiful Moment" },
              { icon: ShieldCheck, value: "Uncompromised Quality", label: "Crafted with Care, Chosen with Confidence" },
              { icon: Store, value: "Visit our Shop", label: "Experience MS Jewellery in Tirupattur" }
            ].map(({ icon: Icon, value, label }) => (
              <div key={value} className="flex min-w-0 items-center gap-2 px-2 py-3 sm:gap-3 sm:px-4 sm:py-5">
                <Icon size={23} className="shrink-0 text-brand-orange sm:h-[25px] sm:w-[25px]" strokeWidth={1.7} aria-hidden="true" />
                <div className="min-w-0">
                  <p className="break-words font-serif text-sm font-bold leading-tight text-brand-blue-dark sm:text-lg">{value}</p>
                  <p className="mt-0.5 text-[10px] leading-tight text-brand-blue-dark/75 sm:text-xs">{label}</p>
                </div>
              </div>
            ))}
          </div>
        </PageContainer>
      </section>

      <section className="py-9 sm:py-12 lg:py-16">
        <PageContainer>
          <div className="grid min-w-0 items-center gap-7 sm:gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="grid min-w-0 grid-cols-2 gap-2.5 sm:gap-3">
              <img src="/images/about_usimage.png" alt="Gold bangles from the MS Jewellery collection" className="h-44 w-full min-w-0 rounded-xl object-cover shadow-md sm:h-64 sm:rounded-2xl lg:h-72" loading="lazy" />
              <img src="/images/about.png" alt="Diamond necklace and earrings from the MS Jewellery collection" className="mt-6 h-44 w-full min-w-0 rounded-xl object-cover shadow-md sm:mt-10 sm:h-64 sm:rounded-2xl lg:mt-12 lg:h-72" loading="lazy" />
              <div className="col-span-2 flex min-w-0 items-center gap-3 rounded-xl border border-brand-blue/20 bg-brand-blue/5 px-3 py-3 sm:px-4">
                <Heart size={22} className="shrink-0 text-brand-orange" aria-hidden="true" />
                <p className="min-w-0 text-justify text-xs leading-5 text-brand-blue-dark/75 sm:text-sm">
                  Jewellery made to celebrate life&apos;s milestones and become part of your story.
                </p>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-brand-orange">About MS Jewellery</p>
              <h2 className="mt-2 font-serif text-2xl font-bold leading-tight text-brand-blue-dark sm:text-3xl lg:text-4xl">Crafting Brighter Moments</h2>
              <p className="mt-4 text-justify text-sm leading-7 text-brand-blue-dark/75">
                MS Jewellery is a trusted jewellery brand dedicated to offering gold, diamond and silver jewellery for every occasion. We bring together thoughtful designs and a tradition of craftsmanship to help you find pieces worth treasuring.
              </p>
              <p className="mt-3 text-justify text-sm leading-7 text-brand-blue-dark/75">
                From everyday favourites to pieces for life&apos;s biggest celebrations, we welcome you to discover jewellery chosen with care and a personal touch.
              </p>
              <div className="mt-5 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 sm:mt-6 sm:gap-3">
                {[
                  { icon: Gem, label: "Exquisite Designs" },
                  { icon: Award, label: "Skilled Craftsmanship" },
                  { icon: ShieldCheck, label: "Quality Focused" },
                  { icon: Heart, label: "Customer First" }
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="flex min-w-0 items-center gap-2 rounded-lg border border-[var(--surface-border)] bg-[var(--surface-card)] px-3 py-3">
                    <Icon size={19} className="shrink-0 text-brand-orange" aria-hidden="true" />
                    <span className="min-w-0 text-xs font-semibold leading-snug text-brand-blue-dark">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* Our Heritage */}
      <section className="relative isolate overflow-hidden bg-brand-blue-dark text-[var(--surface-card)]">
        {/* Clear image on the right */}
        <img
          src="/images/goldproduct.png"
          alt="MS Jewellery collection"
          loading="lazy"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[75%_45%]"
        />

        {/* Darken only the left side; keep the right image clear */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-blue-dark via-brand-blue-dark/80 to-brand-blue/20" />

        <PageContainer className="relative">
          <div className="flex min-h-[240px] items-center py-7 sm:min-h-[270px] sm:py-9 lg:min-h-[310px] lg:py-10">
            <div className="min-w-0 max-w-xl">
              <div className="mb-3 flex items-center gap-3">
                <span className="h-px w-8 bg-brand-orange" />
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-orange sm:text-xs">
                  Our Heritage
                </p>
              </div>

              <h2 className="font-serif text-2xl font-bold leading-tight sm:text-3xl lg:text-4xl">
                Tradition Meets
                <span className="block text-brand-orange">
                  Modern Elegance
                </span>
              </h2>

              <p className="mt-3 max-w-md text-justify text-xs leading-6 text-[color-mix(in_srgb,var(--surface-card)_90%,transparent)] sm:text-sm sm:leading-7">
                From classic inspiration to contemporary design, we celebrate
                the artistry and meaning behind every piece.
              </p>

              <Link
                to="/explore"
                className="group mt-5 inline-flex max-w-full items-center justify-center gap-2 rounded-full bg-brand-orange px-4 py-2.5 text-center text-xs font-bold text-brand-black transition hover:brightness-110 sm:px-5 sm:text-sm"
              >
                Discover Our Collections
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* Why Choose MS Jewellery */}
      <section className="relative overflow-hidden border-y border-[var(--surface-border)] bg-[var(--surface-card)] py-9 sm:py-12 lg:py-16">
        <PageContainer>
          {/* Section heading */}
          <div className="mx-auto mb-7 max-w-2xl text-center sm:mb-10 lg:mb-12">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-orange sm:text-xs">
              The MS Jewellery Difference
            </p>

            <h2 className="mt-2 font-serif text-2xl font-bold text-brand-blue-dark sm:text-3xl lg:text-4xl">
              Why Choose MS Jewellery?
            </h2>

            <p className="mt-3 text-sm leading-7 text-brand-blue-dark/75 sm:text-base">
              More than jewellery, we offer thoughtful designs and a personal
              experience for life's special moments.
            </p>

            <div className="mt-4 flex items-center justify-center gap-2">
              <span className="h-px w-10 bg-brand-orange" />
              <Gem size={17} className="text-brand-orange" aria-hidden="true" />
              <span className="h-px w-10 bg-brand-orange" />
            </div>
          </div>

          {/* Feature image and benefit cards */}
          <div className="grid items-stretch gap-4 lg:grid-cols-[0.9fr_1.1fr] lg:gap-6">
            <div className="relative min-h-[290px] overflow-hidden rounded-2xl border border-brand-blue/15 bg-brand-blue-dark shadow-sm sm:min-h-[380px] lg:min-h-full">
              <img
                src="/images/whychooseus.png"
                alt="Gold necklace, earrings and bangles from the MS Jewellery collection"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-blue-dark/80 via-brand-blue-dark/10 to-transparent" />
              <p className="absolute bottom-5 left-5 right-5 font-serif text-xl font-bold leading-snug text-[var(--surface-card)] sm:text-2xl">
                Beautiful jewellery, chosen with care.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {[
              {
                icon: ShieldCheck,
                number: "01",
                title: "Quality You Can Trust",
                description:
                  "We focus on quality and clear product details to help you shop with confidence.",
              },
              {
                icon: Gem,
                number: "02",
                title: "Beautiful Craftsmanship",
                description:
                  "Explore timeless designs that bring traditional inspiration and modern elegance together.",
              },
              {
                icon: Heart,
                number: "03",
                title: "Personal Attention",
                description:
                  "Find jewellery suited to your style, preferences, and meaningful occasions.",
              },
              {
                icon: Sparkles,
                number: "04",
                title: "For Every Occasion",
                description:
                  "Discover pieces for everyday elegance, celebrations, gifting, and special milestones.",
              },
            ].map(({ icon: Icon, number, title, description }) => (
              <div
                key={title}
                className="group relative min-w-0 overflow-hidden rounded-2xl border border-brand-blue/15 bg-[var(--surface-canvas)] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-brand-blue/40 hover:bg-[var(--surface-card)] hover:shadow-lg sm:p-6"
              >
                {/* Number */}
                <span className="absolute right-4 top-3 font-serif text-4xl font-bold text-[var(--surface-border)] transition-colors group-hover:text-brand-blue/20">
                  {number}
                </span>

                {/* Icon */}
                <div className="relative flex h-12 w-12 items-center justify-center rounded-xl border border-brand-blue/20 bg-brand-blue/5 text-brand-blue transition-colors group-hover:bg-brand-blue group-hover:text-[var(--surface-card)]">
                  <Icon size={23} strokeWidth={1.7} aria-hidden="true" />
                </div>

                <h3 className="mt-4 font-serif text-lg font-bold leading-snug text-brand-blue-dark sm:mt-5">
                  {title}
                </h3>

                <p className="mt-2 text-justify text-sm leading-6 text-brand-blue-dark/75">
                  {description}
                </p>

                <div className="mt-5 h-0.5 w-10 rounded-full bg-brand-orange transition-all duration-300 group-hover:w-16" />
              </div>
            ))}
            </div>
          </div>


        </PageContainer>
      </section>

      {/* Our History Section */}
      <section className="overflow-hidden bg-[var(--surface-canvas)] py-9 sm:py-12 lg:py-20">
        <PageContainer>
          {/* Heading */}
          <div className="mx-auto mb-8 max-w-3xl text-center sm:mb-12 lg:mb-14">
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-brand-orange">
              The MS Jewellery Journey
            </p>

            <h2 className="mt-3 font-serif text-2xl font-bold text-brand-blue-dark sm:text-3xl lg:text-5xl">
              Our History
            </h2>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-brand-blue-dark/75 sm:text-base">
              A journey shaped by tradition, meaningful moments, and a commitment
              to bringing beautiful jewellery into your life.
            </p>

            <div className="mt-5 flex items-center justify-center gap-3">
              <span className="h-px w-14 bg-brand-orange" />
              <Gem size={19} className="text-brand-orange" />
              <span className="h-px w-14 bg-brand-orange" />
            </div>
          </div>

          {/* Wider Timeline */}
          <div className="relative mx-auto max-w-6xl">
            {/* Branded timeline line */}
            <div
              className="absolute bottom-8 left-5 top-8 w-px bg-gradient-to-b from-brand-blue/20 via-brand-blue/60 to-brand-orange/40 md:left-1/2 md:-translate-x-1/2"
              aria-hidden="true"
            />

            {[
              {
                year: "Since 2006",
                title: "The Beginning",
                description:
                  "MS Jewellery began its journey with a commitment to jewellery, personal service, and customer trust.",
                icon: Clock3,
                image: "/images/timeline1.png",
                imageAlt: "Gold necklace and earrings from the MS Jewellery collection",
                side: "left",
                number: "01",
              },
              {
                year: "Growing Together",
                title: "Expanding Our Collections",
                description:
                  "Discover jewellery inspired by tradition and contemporary style, with designs for everyday wear and special occasions.",
                icon: Gem,
                image: "/images/timeline2.png",
                imageAlt: "Diamond necklace and earrings from the MS Jewellery collection",
                side: "right",
                number: "02",
              },
              {
                year: "A Lasting Promise",
                title: "Building Customer Trust",
                description:
                  "We focus on quality, thoughtful service, and helping customers find jewellery for life's most meaningful moments.",
                icon: Handshake,
                image: "/images/timeline3.png",
                imageAlt: "Diamond bracelet and ring from the MS Jewellery collection",
                side: "left",
                number: "03",
              },
              {
                year: "Looking Ahead",
                title: "Our Future Journey",
                description:
                  "Our goal is to continue celebrating every generation with beautiful collections and a warm, personal experience.",
                icon: TrendingUp,
                image: "/images/timeline4.png",
                imageAlt: "Diamond ring from the MS Jewellery collection",
                side: "right",
                number: "04",
              },
            ].map(
              ({
                year,
                title,
                description,
                icon: Icon,
                image,
                imageAlt,
                side,
                number,
              }) => (
                <div key={number} className="relative mb-7 last:mb-0 sm:mb-9 md:mb-12">
                  <div className="grid min-w-0 grid-cols-1 items-center gap-3 pl-12 sm:gap-4 md:grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)] md:gap-5 md:pl-0 lg:grid-cols-[minmax(0,1fr)_64px_minmax(0,1fr)] lg:gap-8">
                    {/* Image side */}
                    <div
                      className={`min-w-0 ${side === "right"
                        ? "md:col-start-3 md:row-start-1"
                        : "md:col-start-1 md:row-start-1"
                        }`}
                    >
                      <div className="group relative overflow-hidden rounded-2xl border border-brand-blue/20 bg-[var(--surface-card)] p-2 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg">
                        <div className="relative h-44 overflow-hidden rounded-xl sm:h-52 lg:h-60">
                          <img
                            src={image}
                            alt={imageAlt}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-brand-blue-dark/65 via-transparent to-transparent" />
                          <span className="absolute bottom-4 left-4 font-serif text-xl font-semibold text-[var(--surface-card)]">
                            MS Jewellery
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 px-3 py-3">
                          <span className="text-xs font-medium text-brand-blue-dark/75">
                            Tradition &amp; Elegance
                          </span>
                          <Gem size={16} className="shrink-0 text-brand-orange" />
                        </div>
                      </div>
                    </div>

                    {/* Timeline marker */}
                    <div
                      className="absolute left-5 top-5 z-10 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border-2 border-brand-orange bg-brand-blue-dark text-[var(--surface-card)] shadow-md md:static md:col-start-2 md:row-start-1 md:mx-auto md:translate-x-0"
                      aria-hidden="true"
                    >
                      <Icon size={18} strokeWidth={1.7} />
                    </div>

                    {/* History content */}
                    <div
                      className={`min-w-0 ${side === "right"
                        ? "md:col-start-1 md:row-start-1"
                        : "md:col-start-3 md:row-start-1"
                        }`}
                    >
                      <div className="relative h-full min-w-0 rounded-2xl border border-brand-blue/15 bg-[var(--surface-card)] p-4 shadow-sm transition duration-300 hover:border-brand-blue/40 hover:shadow-md sm:p-5 md:p-6 lg:p-8">
                        <span className="absolute right-4 top-3 font-serif text-4xl font-bold text-[var(--surface-border)] sm:right-6 sm:top-4 sm:text-5xl">
                          {number}
                        </span>

                        <div className="relative">
                          <span className="inline-flex rounded-full border border-brand-blue/20 bg-brand-blue/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-blue-dark sm:text-xs">
                            {year}
                          </span>

                          <h3 className="mt-3 font-serif text-lg font-bold leading-snug text-brand-blue-dark sm:mt-4 sm:text-xl lg:text-2xl">
                            {title}
                          </h3>

                          <p className="mt-3 text-justify text-sm leading-6 text-brand-blue-dark/75 sm:leading-7">
                            {description}
                          </p>

                          <div className="mt-5 h-px w-16 bg-brand-orange" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>

          {/* Bottom CTA */}
          <div className="mt-10 text-center sm:mt-14">
            <p className="mb-4 font-serif text-lg text-brand-blue-dark sm:text-xl">
              Find a piece to be part of your story.
            </p>

            <Link
              to="/explore"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-brand-orange/70 bg-brand-blue-dark px-7 py-3 text-sm font-bold text-brand-orange-light shadow-sm transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark"
            >
              Explore Our Collections
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </PageContainer>
      </section>

    </main>
  );
}
