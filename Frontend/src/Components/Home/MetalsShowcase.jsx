
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import api from "../../api";
import PageContainer from "../CommenComponents/PageContainer";

const METAL_ORDER = ["gold", "silver", "diamond", "platinum"];
const METAL_BACKGROUNDS = {
  gold: "/images/metal/goldmetal.png",
  silver: "/images/metal/silvermetal.png",
  diamond: "/images/metal/diamondmetal.png",
  platinum: "/images/metal/platinummetal.png",
};
function getMetalKey(name = "") {
  return METAL_ORDER.find((metal) => name.toLowerCase().includes(metal));
}

export default function MetalsShowcase() {
  const [metals, setMetals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    api
      .get("/metals", { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new TypeError("The metals response must be an array");
        }

        const activeMetals = data.filter(
          (metal) => String(metal.status || "").toLowerCase() === "active"
        );
        setMetals(
          activeMetals.sort((first, second) => {
            const firstOrder = METAL_ORDER.findIndex((name) =>
              String(first.name || "").toLowerCase().includes(name)
            );
            const secondOrder = METAL_ORDER.findIndex((name) =>
              String(second.name || "").toLowerCase().includes(name)
            );
            return (firstOrder === -1 ? METAL_ORDER.length : firstOrder)
              - (secondOrder === -1 ? METAL_ORDER.length : secondOrder);
          })
        );
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return;

        console.error("Failed to load metals:", requestError);
        setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);


  return (
    <section
      className="bg-surface-canvas py-3 sm:py-4"
      aria-label="Explore our metal collections"
    >
      <PageContainer>
        {loading ? (
          <p className="py-12 text-center text-sm text-text-muted" role="status">
            Loading metals...
          </p>
        ) : error ? (
          <p className="py-12 text-center text-sm text-text-muted" role="alert">
            Metals could not be loaded. Please try again later.
          </p>
        ) : metals.length === 0 ? (
          <p className="py-12 text-center text-sm text-text-muted">
            No active metals are available.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2">
            {metals.map((metal) => {
              const exploreUrl = `/explore?metal=${encodeURIComponent(
                metal.name
              )}`;
              const metalKey = getMetalKey(metal.name);
              const background = METAL_BACKGROUNDS[metalKey];
              const overlayGradient =
                metalKey === "silver"
                  ? "from-brand-blue-dark/95 via-brand-blue-dark/90 to-transparent"
                  : "from-brand-blue-dark/95 via-brand-blue-dark/75 to-transparent";
              const hasNoTextOverlay = ["silver", "diamond", "platinum"].includes(
                metalKey
              );
              const hasLightTextBackground = ["silver", "diamond"].includes(
                metalKey
              );

              return (
                <article
                  key={metal.id}
                  className="group relative flex min-h-[170px] flex-col justify-center overflow-hidden rounded-xl border border-brand-orange/35 bg-brand-blue-dark bg-cover bg-center px-5 py-5 shadow-md transition-shadow hover:shadow-lg sm:min-h-[190px] sm:px-8 sm:py-6 lg:min-h-[205px]"
                  style={background ? { backgroundImage: `url('${background}')` } : undefined}
                >
                  {!hasNoTextOverlay && (
                    <div
                      className={`pointer-events-none absolute inset-0 z-0 bg-gradient-to-r ${overlayGradient}`}
                      aria-hidden="true"
                    />
                  )}

                  <div className="relative z-[1] w-full max-w-[68%] sm:max-w-[62%]">
                    <h3
                      className={`mt-1 font-serif text-2xl font-bold leading-tight drop-shadow-sm sm:text-3xl ${
                        hasLightTextBackground
                          ? "text-brand-blue-dark"
                          : "text-[var(--surface-card)]"
                      }`}
                    >
                      {metal.name}
                    </h3>

                    {metal.purity && (
                      <p
                        className={`mt-1 text-xs font-bold uppercase tracking-wide ${
                          hasLightTextBackground
                            ? "text-brand-blue-dark"
                            : "text-brand-orange-light"
                        }`}
                      >
                        {metal.purity}
                      </p>
                    )}

                    {metal.description && (
                      <p
                        className={`mt-1.5 line-clamp-2 text-xs font-medium leading-relaxed ${
                          hasLightTextBackground
                            ? "text-brand-blue-dark"
                            : "text-[var(--surface-card)]"
                        }`}
                      >
                        {metal.description}
                      </p>
                    )}

                    <Link
                      to={exploreUrl}
                      className="mt-3 inline-flex items-center gap-2 rounded-full bg-brand-orange px-4 py-2 text-xs font-bold text-brand-black shadow-sm transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange-light sm:mt-4"
                    >
                      Explore {metal.name}
                      <ArrowRight
                        size={14}
                        className="transition-transform group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>

                </article>
              );
            })}
          </div>
        )}
      </PageContainer>
    </section>
  );
}
