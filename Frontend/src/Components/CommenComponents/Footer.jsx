
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaFacebookF,
  FaInstagram,
  FaWhatsapp,
  FaPinterestP,
  FaYoutube,
} from "react-icons/fa";
import {
  ArrowRight,
  Mail,
  Phone,
  MapPin,
  Gem,
  Sparkles,
  ShieldCheck,
  Truck,
  Headset,
  ChevronRight,
} from "lucide-react";
import PageContainer from "./PageContainer";
import api from "../../api";
import useGoldRates from "../../PrivateRouter/useGoldRates";
import {
  SHOP_ADDRESS,
  SHOP_PHONE_E164,
  SHOP_PHONE_LABEL,
  SHOP_WHATSAPP_URL,
  SHOP_EMAIL,
  SHOP_INSTAGRAM_URL
} from "../../utils/shopContact";

const Footer = () => {
  const { openRates } = useGoldRates();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const loadCategories = async () => {
      try {
        const [categoryResponse, firstProductsResponse] = await Promise.all([
          api.get("/categories", { signal: controller.signal }),
          api.get("/products", {
            params: { page: 1, limit: 100, status: "Active", view: "summary" },
            signal: controller.signal
          })
        ]);
        if (!Array.isArray(categoryResponse.data)) {
          throw new TypeError("Footer categories response must be an array");
        }
        if (!Array.isArray(firstProductsResponse.data?.products)) {
          throw new TypeError("Active products response must contain a products array");
        }

        const totalPages = Math.max(
          1,
          Number(firstProductsResponse.data.pagination?.totalPages) || 1
        );
        const remainingProductsResponses = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) =>
            api.get("/products", {
              params: { page: index + 2, limit: 100, status: "Active", view: "summary" },
              signal: controller.signal
            })
          )
        );
        const productResponses = [firstProductsResponse, ...remainingProductsResponses];
        const productCategories = new Set(productResponses.flatMap((response) => {
          if (!Array.isArray(response.data?.products)) {
            throw new TypeError("An active products response must contain a products array");
          }
          return response.data.products
            .map((product) => String(product.category || "").trim().toLowerCase())
            .filter(Boolean);
        }));

        const activeCategories = categoryResponse.data
          .filter((category) => (category.status || "Active") === "Active")
          .filter((category) => productCategories.has(String(category.name || "").trim().toLowerCase()))
          .sort((first, second) => Number(first.id) - Number(second.id))
          .slice(0, 7);
        setCategories(activeCategories);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Failed to load footer categories:", error);
          setCategoriesError(true);
        }
      } finally {
        if (!controller.signal.aborted) setCategoriesLoading(false);
      }
    };

    void loadCategories();
    return () => controller.abort();
  }, []);

  const handleSubscribe = (event) => {
    event.preventDefault();
    if (!email.trim()) return;

    // Connect your newsletter API here.
    setSubscribed(true);
    setEmail("");
  };

  const links = [
    { label: "Home", to: "/" },
    { label: "About Us", to: "/about" },
    { label: "Explore", to: "/explore" },
    { label: "Metal Rates" },
    { label: "Contact Us", to: "/contactus" },
  ];

  const socialLinks = [
    {
      label: "Facebook",
      href: "https://www.facebook.com/",
      icon: <FaFacebookF />,
    },
    {
      label: "Instagram",
      href: SHOP_INSTAGRAM_URL,
      icon: <FaInstagram />,
    },
    {
      label: "WhatsApp",
      href: SHOP_WHATSAPP_URL,
      icon: <FaWhatsapp />,
    },
    {
      label: "Pinterest",
      href: "https://www.pinterest.com/",
      icon: <FaPinterestP />,
    },
    {
      label: "YouTube",
      href: "https://www.youtube.com/",
      icon: <FaYoutube />,
    },
  ];

  const columnHeading =
    "font-serif text-xl font-semibold text-brand-orange-light";

  const goldDivider =
    "relative mb-6 mt-4 h-px w-full bg-gradient-to-r from-brand-orange-dark/20 via-brand-orange to-brand-orange-dark/20";

  const footerLink =
    "group flex items-center gap-2.5 text-[14px] text-[color-mix(in_srgb,var(--surface-card)_75%,transparent)] transition-all duration-300 hover:translate-x-1 hover:text-brand-orange-light";

  return (
    <footer className="relative overflow-hidden bg-brand-blue-dark text-[var(--surface-card)]">

      {/* Luxury background decoration */}
      <div className="pointer-events-none absolute -left-28 top-20 h-72 w-72 rounded-full border border-brand-orange/10" />
      <div className="pointer-events-none absolute -right-28 bottom-12 h-80 w-80 rounded-full border border-brand-orange/10" />

      <div className="pointer-events-none absolute left-0 top-0 h-full w-24 opacity-[0.08]">
        <div className="h-full border-r border-brand-orange" />
      </div>

      <PageContainer>

        {/* Trust strip */}
        <div className="grid grid-cols-1 border-b border-brand-orange/50 sm:grid-cols-2 lg:grid-cols-4">

          {[
            {
              icon: <Sparkles size={25} strokeWidth={1.5} />,
              title: "TIMELESS DESIGNS",
              subtitle: "Traditional styles for every occasion",
            },
            {
              icon: <ShieldCheck size={25} strokeWidth={1.5} />,
              title: "CERTIFIED JEWELLERY",
              subtitle: "Quality you can trust",
            },
            {
              icon: <Gem size={25} strokeWidth={1.5} />,
              title: "PREMIUM COLLECTIONS",
              subtitle: "Gold · Diamond · Silver",
            },
            {
              icon: <Headset size={25} strokeWidth={1.5} />,
              title: "CUSTOMER SUPPORT",
              subtitle: "Here whenever you need us",
            },
          ].map((item, index) => (
            <div
              key={item.title}
              className={`flex items-center justify-center gap-4 px-3 py-6 ${
                index !== 3
                  ? "lg:border-r lg:border-brand-orange/40"
                  : ""
              }`}
            >
              <span className="shrink-0 text-brand-orange-bright">
                {item.icon}
              </span>

              <div>
                <h3 className="text-[11px] font-bold tracking-[0.12em] text-brand-orange-light sm:text-xs">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-[color-mix(in_srgb,var(--surface-card)_65%,transparent)]">
                  {item.subtitle}
                </p>
              </div>
            </div>
          ))}

        </div>

        {/* Main footer columns */}
        <div className="grid grid-cols-1 gap-x-9 gap-y-12 py-14 sm:grid-cols-2 lg:grid-cols-12 lg:gap-x-8 lg:py-16">

          {/* Brand */}
          <div className="lg:col-span-3">

            <Link to="/" className="inline-flex items-center">
              <img
                src="/images/MS_Jewel.png"
                alt="MS Jewellery"
                className="h-32 w-48 rounded-xl bg-white p-2 object-contain object-left"
              />
            </Link>

            <p className="mt-5 max-w-sm text-sm leading-7 text-[color-mix(in_srgb,var(--surface-card)_75%,transparent)]">
              Where tradition meets timeless beauty. Explore our
              exquisite collection of gold, diamond and silver jewellery,
              crafted for your most cherished moments.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.label}
                  title={social.label}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-brand-orange/70 text-brand-orange-light transition-all duration-300 hover:-translate-y-1 hover:bg-brand-orange hover:text-brand-blue-dark"
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Quick links */}
          <div className="lg:col-span-2">

            <h3 className={columnHeading}>Quick Links</h3>
            <div className={goldDivider}>
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-blue-dark px-2 text-brand-orange">
                ❖
              </span>
            </div>

            <ul className="space-y-4">
              {links.map((link) => (
                <li key={link.label}>
                  {link.label === "Metal Rates" ? (
                    <button
                      type="button"
                      onClick={() => openRates()}
                      aria-haspopup="dialog"
                      className={`${footerLink} w-full border-0 bg-transparent p-0 text-left font-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange`}
                    >
                      <ChevronRight
                        size={15}
                        className="shrink-0 text-brand-orange"
                      />
                      {link.label}
                    </button>
                  ) : (
                    <Link to={link.to} className={footerLink}>
                      <ChevronRight
                        size={15}
                        className="shrink-0 text-brand-orange"
                      />
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Collections */}
          <div className="lg:col-span-2">

            <h3 className={columnHeading}>Our Collections</h3>
            <div className={goldDivider}>
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-blue-dark px-2 text-brand-orange">
                ❖
              </span>
            </div>

            <ul className="space-y-4">
              {categoriesLoading ? (
                <li className="text-sm text-[color-mix(in_srgb,var(--surface-card)_65%,transparent)]" role="status">
                  Loading categories...
                </li>
              ) : categoriesError ? (
                <li className="text-sm text-[color-mix(in_srgb,var(--surface-card)_65%,transparent)]" role="status">
                  Categories are temporarily unavailable.
                </li>
              ) : categories.length ? categories.map((category) => (
                <li key={category.id || category.catId || category.name}>
                  <Link to={`/explore?category=${encodeURIComponent(category.name)}`} className={footerLink}>
                    <ChevronRight
                      size={15}
                      className="shrink-0 text-brand-orange"
                    />
                    {category.name}
                  </Link>
                </li>
              )) : (
                <li className="text-sm text-[color-mix(in_srgb,var(--surface-card)_65%,transparent)]">
                  No active categories.
                </li>
              )}
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-2">

            <h3 className={columnHeading}>Contact Us</h3>
            <div className={goldDivider}>
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-blue-dark px-2 text-brand-orange">
                ❖
              </span>
            </div>

            <div className="space-y-5">

              <a
                href={`tel:${SHOP_PHONE_E164}`}
                className="group flex items-start gap-3 text-sm leading-6 text-[color-mix(in_srgb,var(--surface-card)_80%,transparent)] transition hover:text-brand-orange-light"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand-orange/60 text-brand-orange">
                  <Phone size={16} />
                </span>
                <span className="break-words pt-1">
                  {SHOP_PHONE_LABEL}
                </span>
              </a>

              <a
                href={`mailto:${SHOP_EMAIL}`}
                className="group flex items-start gap-3 text-sm leading-6 text-[color-mix(in_srgb,var(--surface-card)_80%,transparent)] transition hover:text-brand-orange-light"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand-orange/60 text-brand-orange">
                  <Mail size={16} />
                </span>
                <span className="break-all pt-1">
                  {SHOP_EMAIL}
                </span>
              </a>

              <div className="flex items-start gap-3 text-sm leading-6 text-[color-mix(in_srgb,var(--surface-card)_80%,transparent)]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand-orange/60 text-brand-orange">
                  <MapPin size={16} />
                </span>
                <span className="pt-1">
                  {SHOP_ADDRESS}
                </span>
              </div>

            </div>
          </div>

          {/* Newsletter */}
          <div className="lg:col-span-3">

            <h3 className={columnHeading}>
              Subscribe to Our Newsletter
            </h3>

            <div className={goldDivider}>
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-blue-dark px-2 text-brand-orange">
                ❖
              </span>
            </div>

            <p className="text-sm leading-7 text-[color-mix(in_srgb,var(--surface-card)_75%,transparent)]">
              Get the latest collections, exclusive offers and jewellery
              inspiration delivered to your inbox.
            </p>

            <form
              onSubmit={handleSubscribe}
              className="mt-6 flex overflow-hidden rounded-full border border-brand-orange bg-[color-mix(in_srgb,var(--surface-card)_5%,transparent)] p-1"
            >
              <label
                htmlFor="footer-subscription-email"
                className="sr-only"
              >
                Email address
              </label>

              <span className="flex shrink-0 items-center pl-3 text-brand-orange">
                <Mail size={19} />
              </span>

              <input
                id="footer-subscription-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setSubscribed(false);
                }}
                placeholder="Your email address"
                required
                className="min-w-0 flex-1 bg-transparent px-3 py-3 text-xs text-[var(--surface-card)] outline-none placeholder:text-[color-mix(in_srgb,var(--surface-card)_55%,transparent)]"
              />

              <button
                type="submit"
                aria-label="Subscribe to newsletter"
                className="flex shrink-0 items-center justify-center gap-2 rounded-full bg-brand-gold-light px-4 py-3 text-xs font-bold text-brand-blue-dark transition hover:bg-brand-gold-lighter"
              >
                <span>Subscribe</span>
                <ArrowRight size={15} />
              </button>
            </form>

            {subscribed && (
              <p role="status" className="mt-3 text-xs text-brand-orange-light">
                Thank you for subscribing!
              </p>
            )}

            {/* Newsletter benefits */}
            <div className="mt-7 grid grid-cols-2 gap-y-5">

              <div className="flex items-center gap-2 text-xs text-[color-mix(in_srgb,var(--surface-card)_80%,transparent)]">
                <Gem size={18} className="text-brand-orange" />
                <span>Exclusive Offers</span>
              </div>

              <div className="flex items-center gap-2 text-xs text-[color-mix(in_srgb,var(--surface-card)_80%,transparent)]">
                <ShieldCheck size={18} className="text-brand-orange" />
                <span>New Arrivals</span>
              </div>

              <div className="flex items-center gap-2 text-xs text-[color-mix(in_srgb,var(--surface-card)_80%,transparent)]">
                <Truck size={18} className="text-brand-orange" />
                <span>Special Collections</span>
              </div>

              <div className="flex items-center gap-2 text-xs text-[color-mix(in_srgb,var(--surface-card)_80%,transparent)]">
                <Gem size={18} className="text-brand-orange" />
                <span>Member Updates</span>
              </div>

            </div>
          </div>

        </div>

        {/* Ornamental bottom divider */}
        <div className="relative flex items-center">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent via-brand-orange to-brand-orange" />
          <span className="px-4 font-serif text-2xl text-brand-orange">
            ❋
          </span>
          <div className="h-px flex-1 bg-gradient-to-l from-transparent via-brand-orange to-brand-orange" />
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col items-center justify-between gap-5 py-6 text-center sm:flex-row sm:text-left">

          <p className="text-xs text-[color-mix(in_srgb,var(--surface-card)_65%,transparent)]">
            © {new Date().getFullYear()} MS Jewellery. All Rights Reserved.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[color-mix(in_srgb,var(--surface-card)_65%,transparent)]">
            <Link
              to="/privacy-policy"
              className="transition hover:text-brand-orange-light"
            >
              Privacy Policy
            </Link>

            <span className="hidden h-3 w-px bg-brand-orange/60 sm:block" />

            <Link
              to="/terms"
              className="transition hover:text-brand-orange-light"
            >
              Terms & Conditions
            </Link>

            <span className="hidden h-3 w-px bg-brand-orange/60 sm:block" />

            <Link
              to="/return-policy"
              className="transition hover:text-brand-orange-light"
            >
              Return Policy
            </Link>
          </div>

        </div>

      </PageContainer>
    </footer>
  );
};

export default Footer;
