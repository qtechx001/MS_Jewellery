
import React, { useContext, useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Search,
  Heart,
  ShoppingBag,
  UserRound,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Gem,
  Truck,
  ShieldCheck,
  Headset,
  Phone,
  MapPin,
  LogOut,
  MessageCircle,
} from "lucide-react";
import PageContainer from "./PageContainer";
import WishlistDrawer from "./WishlistDrawer";
import { useAuth } from "../../PrivateRouter/AuthContext";
import { StoreContext } from "../../PrivateRouter/StoreContext";
import { useConfirmation } from "../../PrivateRouter/ConfirmationContext";
import api from "../../api";
import { formatCurrency } from "../../utils/currency";

const EnquiriesPopup = React.lazy(() => import("../../Admin/Pages/Enquiries.jsx"));

const INFO_PAGES = [
  { label: "About Us", to: "/about" },
  { label: "Contact Us", to: "/contactus" },
  { label: "Privacy Policy", to: "/privacy-policy" },
];

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, profileName } = useAuth();
  const { cart, wishlist } = useContext(StoreContext);
  const confirm = useConfirmation();

  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [addEnquiryOpen, setAddEnquiryOpen] = useState(false);
  const [enquiryProduct, setEnquiryProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [metals, setMetals] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);

  useEffect(() => {
    const handleProductEnquiry = (event) => {
      setEnquiryProduct(event.detail);
      setAddEnquiryOpen(true);
    };
    window.addEventListener("open-product-enquiry", handleProductEnquiry);
    return () => window.removeEventListener("open-product-enquiry", handleProductEnquiry);
  }, []);

  const wishlistCount = wishlist.length;
  const cartCount = cart.length;
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";
  const currentParams = new URLSearchParams(location.search);
  const selectedCategories = currentParams.getAll("category");
  const selectedMetals = currentParams.getAll("metal");
  const isCategoryActive = (name) =>
    selectedCategories.some((category) => category.toLowerCase() === name.toLowerCase());
  const isMetalActive = (name) =>
    selectedMetals.some((metal) => metal.toLowerCase() === name.toLowerCase());
  const hasCategoryFilter = selectedCategories.length > 0;
  const hasMetalFilter = selectedMetals.length > 0;
  const hasCollectionFilter = hasCategoryFilter || hasMetalFilter;
  const isInfoPageActive = INFO_PAGES.some((page) => page.to === location.pathname);

  useEffect(() => {
    const query = search.trim();
    if (query.length < 2) return undefined;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(false);

      try {
        const response = await api.get("/products", {
          params: { page: 1, limit: 8, search: query, status: "Active" },
          signal: controller.signal,
        });
        if (!Array.isArray(response.data?.products)) {
          throw new TypeError("The product search response must contain a products array");
        }
        setSearchResults(response.data.products);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Failed to search products:", error);
          setSearchResults([]);
          setSearchError(true);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();

    const loadNavigationOptions = async () => {
      const [categoryResult, metalResult] = await Promise.allSettled([
        api.get("/categories", { signal: controller.signal }),
        api.get("/metals", { signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      if (categoryResult.status === "fulfilled" && Array.isArray(categoryResult.value.data)) {
        const activeCategories = categoryResult.value.data
          .filter((category) => (category.status || "Active") === "Active")
          .sort((first, second) => Number(first.id) - Number(second.id));
        setCategories(activeCategories);
        setSelectedCategory(activeCategories[0] || null);
      } else if (categoryResult.status === "rejected") {
        console.error("Failed to load navbar categories:", categoryResult.reason);
      } else {
        console.error("Navbar category response must be an array");
      }

      if (metalResult.status === "fulfilled" && Array.isArray(metalResult.value.data)) {
        setMetals(metalResult.value.data.filter((metal) => metal.status === "Active"));
      } else if (metalResult.status === "rejected") {
        console.error("Failed to load navbar metals:", metalResult.reason);
      } else {
        console.error("Navbar metal response must be an array");
      }
    };

    loadNavigationOptions();
    return () => controller.abort();
  }, []);

  const navLinkClass = ({ isActive }) =>
    `relative flex h-[76px] items-center justify-center whitespace-nowrap px-3 text-[15px] font-semibold transition-all duration-300 xl:px-4
    after:absolute after:bottom-3 after:left-1/2 after:h-[2px] after:-translate-x-1/2 after:bg-brand-blue-dark after:transition-all after:duration-300 hover:after:bg-brand-blue-dark
    ${
      isActive
        ? "text-brand-blue-dark after:w-8 hover:text-brand-blue-dark"
        : "text-brand-blue-dark after:w-0 hover:text-brand-blue-dark hover:after:w-7"
    }`;

  const iconButtonClass =
    "relative flex min-w-[52px] flex-col items-center gap-1 text-brand-black transition duration-300 hover:text-brand-blue";

  const iconCircleClass =
    "flex h-10 w-10 items-center justify-center rounded-full border border-brand-orange/70 bg-brand-blue-dark text-brand-orange-light shadow-sm transition duration-300 group-hover:border-brand-orange-light group-hover:bg-brand-orange-light group-hover:text-brand-blue-dark";

  const handleSearch = (event) => {
    event.preventDefault();

    const query = search.trim();
    if (!query) return;

    // Keep this route aligned with your existing shop search implementation.
    setMobileSearchOpen(false);
    navigate(`/explore?search=${encodeURIComponent(query)}`);
  };

  const getSearchProductImage = (product) => {
    const variantImage = product.variants?.find(
      (variant) => Array.isArray(variant.images) && variant.images.length > 0
    )?.images?.[0];
    const productImage = Array.isArray(product.images) ? product.images[0] : null;
    return getImageUrl(variantImage || productImage);
  };

  const openProductDetails = (product) => {
    const productId = product.id ?? product.product_id ?? product.productId;
    if (!productId) {
      console.error("Cannot open a search result without a product ID:", product);
      return;
    }
    navigate(`/product/${productId}`);
  };

  const renderSearchResults = (id) => {
    if (search.trim().length < 2) return null;

    return (
      <div
        id={id}
        className="absolute inset-x-0 top-full z-[70] mt-2 max-h-[min(60vh,420px)] overflow-y-auto rounded-xl border border-[#eadfce] bg-white p-2 text-left shadow-xl"
        role="listbox"
        aria-label="Matching products"
      >
        {searching ? (
          <p className="px-3 py-4 text-sm text-[#746b5d]" role="status">Searching products...</p>
        ) : searchError ? (
          <p className="px-3 py-4 text-sm text-rose-700" role="alert">Could not load product matches. Try again.</p>
        ) : searchResults.length ? (
          searchResults.map((product) => {
            const productId = product.id ?? product.product_id ?? product.productId;
            const image = getSearchProductImage(product);
            return (
              <button
                key={productId || product.product_code || product.name}
                type="button"
                role="option"
                aria-selected="false"
                onClick={() => openProductDetails(product)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-[#f5f7f2] focus:bg-[#f5f7f2] focus:outline-none"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f6efe4]">
                  {image ? (
                    <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <Gem size={18} className="text-[#174a38]" aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#30271b]">{product.name}</span>
                  <span className="mt-0.5 block truncate text-xs text-[#746b5d]">
                    {[product.category, product.metal_type, product.product_code].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-bold text-[#174a38]">
                  {formatCurrency(product.offer_price ?? product.final_selling_price ?? product.mrp ?? 0)}
                </span>
              </button>
            );
          })
        ) : (
          <p className="px-3 py-4 text-sm text-[#746b5d]">No matching active products found.</p>
        )}
      </div>
    );
  };

  const closeMenus = () => {
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    setAccountOpen(false);
  };

  const handleLogout = async () => {
    const confirmed = await confirm({
      title: "Log out?",
      message: "Are you sure you want to log out of your account?",
      confirmLabel: "Log Out"
    });
    if (!confirmed) return;

    try {
      await logout();
      closeMenus();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleCategoryClick = (category, subcategory) => {
    closeMenus();
    const params = new URLSearchParams({ category: category.name });
    if (subcategory) params.set("subcategory", subcategory);
    navigate(`/explore?${params.toString()}`);
  };

  const handleMetalClick = (metalName) => {
    closeMenus();
    navigate(`/explore?metal=${encodeURIComponent(metalName)}`);
  };

  const getImageUrl = (image) => {
    if (!image || /^(https?:|data:|blob:)/i.test(image)) return image || "";
    const backendUrl = (
      import.meta.env.VITE_BACKEND_URL ||
      import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, "") ||
      "http://localhost:5000"
    ).replace(/\/$/, "");
    return `${backendUrl}${image.startsWith("/") ? image : `/${image}`}`;
  };

  const getCategoryImage = (category) => {
    const images = Array.isArray(category.images) ? category.images : [];
    return getImageUrl(images[0]);
  };

  const getCategorySubcategories = (category) =>
    Array.isArray(category?.subcategory) ? category.subcategory.filter(Boolean) : [];

  return (
    <>
    <header className="site-header sticky top-0 z-50 w-full [&_a]:cursor-pointer [&_button]:cursor-pointer">

      

      {/* Main navbar */}
      <nav className="site-navbar relative bg-[#FFFFFF] text-brand-black">

        {/* Subtle ornamental background */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-30">
          <div className="absolute -left-12 -top-20 h-48 w-48 rounded-full border border-brand-blue/30" />
          <div className="absolute -right-12 -top-20 h-48 w-48 rounded-full border border-brand-blue/30" />
        </div>

        <PageContainer>
          <div className="relative flex min-h-[76px] items-center justify-between gap-3 py-1 lg:min-h-[84px] lg:gap-4">

            {/* Logo */}
            <Link
              to="/"
              onClick={closeMenus}
              className="flex shrink-0 items-center"
              aria-label="MS Jewellery home"
            >
              <img
                src="/images/MS_Jewel.png"
                alt="MS Jewellery"
                className="h-[68px] w-[104px] object-contain sm:w-[112px] lg:h-[76px] lg:w-[118px]"
              />
            </Link>

            {/* Desktop navigation */}
            <div className="hidden min-w-0 flex-1 items-center justify-center lg:flex">

              <NavLink to="/" end className={navLinkClass} style={{ fontWeight: 600 }}>
                Home
              </NavLink>

              <NavLink
                to="/explore"
                className={(navState) => navLinkClass({
                  ...navState,
                  isActive: navState.isActive && !hasCollectionFilter,
                })}
                style={{ fontWeight: 600 }}
              >
                Explore
              </NavLink>

              {/* Category dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setOpenDropdown("categories")}
                onMouseLeave={() => setOpenDropdown(null)}
              >
                <button
                  type="button"
                  onClick={() => {
                    const next = openDropdown === "categories" ? null : "categories";
                    setOpenDropdown(next);
                    if (next) setSelectedCategory(categories[0] || null);
                  }}
                  aria-expanded={openDropdown === "categories"}
                  style={{ fontWeight: 600 }}
                  className={`relative flex h-[76px] items-center gap-2 px-3 text-[15px] font-semibold transition duration-300 after:absolute after:bottom-3 after:left-1/2 after:h-[2px] after:-translate-x-1/2 after:bg-brand-blue-dark after:transition-all hover:after:bg-brand-blue-dark xl:px-4 ${
                    openDropdown === "categories" || hasCategoryFilter
                      ? "text-brand-blue-dark after:w-8 hover:text-brand-blue-dark"
                      : "text-brand-blue-dark after:w-0 hover:text-brand-blue-dark hover:after:w-7"
                  }`}
                >
                  Category
                  <ChevronDown
                    size={17}
                    className={`transition-transform duration-300 ${
                      openDropdown === "categories" ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {openDropdown === "categories" && (
                  <div className="absolute left-0 top-full z-50 flex min-w-[300px] rounded-xl border border-[#e6d5b2] bg-[#fffdf7] p-2 shadow-[0_12px_28px_rgba(30,50,35,0.16)]">
                    <div className="max-h-[min(70vh,520px)] w-[275px] overflow-y-auto">
                      {categories.map((category) => {
                        const categoryId = category.id || category.catId;
                        const selectedId = selectedCategory?.id || selectedCategory?.catId;
                        const isSelected =
                          selectedId === categoryId || isCategoryActive(category.name);
                        const image = getCategoryImage(category);

                        return (
                          <div
                            key={categoryId}
                            onMouseEnter={() => setSelectedCategory(category)}
                            onFocus={() => setSelectedCategory(category)}
                            className={`flex items-center rounded-lg pr-2 transition ${
                              isSelected
                                ? "bg-brand-blue/10"
                                : "hover:bg-brand-blue/10"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleCategoryClick(category)}
                              aria-current={isCategoryActive(category.name) ? "page" : undefined}
                              className={`flex min-w-0 flex-1 items-center gap-3 px-2 py-2.5 text-left text-sm transition-colors ${
                                isSelected
                                  ? "font-semibold text-brand-blue-dark"
                                  : "font-medium text-[#30271b] hover:text-brand-blue-dark"
                              }`}
                            >
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#fbf5e9]">
                                {image ? (
                                  <img src={image} alt="" className="h-8 w-8 object-contain" loading="lazy" />
                                ) : (
                                  <Gem size={17} className="text-[#174a38]" aria-hidden="true" />
                                )}
                              </span>
                              <span className="truncate">{category.name}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Show ${category.name} subcategories`}
                              onClick={() => setSelectedCategory(category)}
                              className="rounded-md p-2 text-brand-blue transition"
                            >
                              <ChevronRight size={16} />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {selectedCategory && (
                      <div className="ml-2 w-[230px] border-l border-[#efe5d4] py-1 pl-2">
                        <p className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#9a7a42]">
                          {selectedCategory.name}
                        </p>
                        {getCategorySubcategories(selectedCategory).length ? (
                          getCategorySubcategories(selectedCategory).map((subcategory) => (
                            <button
                              key={subcategory}
                              type="button"
                              onClick={() => handleCategoryClick(selectedCategory, subcategory)}
                              className="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-[#514638] transition hover:bg-brand-blue/10 hover:text-brand-blue-dark"
                            >
                              {subcategory}
                            </button>
                          ))
                        ) : (
                          <p className="px-3 py-2 text-sm text-[#8a8174]">No subcategories</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Metal dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setOpenDropdown("metals")}
                onMouseLeave={() => setOpenDropdown(null)}
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenDropdown(
                      openDropdown === "metals" ? null : "metals"
                    )
                  }
                  aria-expanded={openDropdown === "metals"}
                  style={{ fontWeight: 600 }}
                  className={`relative flex h-[76px] items-center gap-2 px-3 text-[15px] font-semibold transition duration-300 after:absolute after:bottom-3 after:left-1/2 after:h-[2px] after:-translate-x-1/2 after:bg-brand-blue-dark after:transition-all hover:after:bg-brand-blue-dark xl:px-4 ${
                    openDropdown === "metals" || hasMetalFilter
                      ? "text-brand-blue-dark after:w-8 hover:text-brand-blue-dark"
                      : "text-brand-blue-dark after:w-0 hover:text-brand-blue-dark hover:after:w-7"
                  }`}
                >
                  Metal
                  <ChevronDown
                    size={17}
                    className={`transition-transform duration-300 ${
                      openDropdown === "metals" ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {openDropdown === "metals" && (
                  <div className="absolute left-0 top-full z-50 w-[250px] rounded-xl border border-[#e6d5b2] bg-[#fffdf7] p-2 shadow-[0_12px_28px_rgba(30,50,35,0.16)]">
                    <div className="border-b border-[#eee4d0] px-4 py-3">
                      <p className="font-serif text-base text-brand-blue">
                        Shop by Metal
                      </p>
                    </div>

                    {metals.map((metal) => (
                      <button
                        key={metal.id}
                        type="button"
                        onClick={() => handleMetalClick(metal.name)}
                        aria-current={isMetalActive(metal.name) ? "page" : undefined}
                        className={`flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm font-medium transition hover:bg-brand-blue/10 hover:text-brand-blue-dark ${
                          isMetalActive(metal.name) ? "bg-brand-blue/10 text-brand-blue-dark" : "text-[#30271b]"
                        }`}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#efe5d4] bg-[#fbf5e9]">
                          {metal.image ? (
                            <img src={getImageUrl(metal.image)} alt="" className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <Gem size={17} className="text-[#174a38]" aria-hidden="true" />
                          )}
                        </span>
                        {metal.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div
                className="relative"
                onMouseEnter={() => setOpenDropdown("pages")}
                onMouseLeave={() => setOpenDropdown(null)}
              >
                <button
                  type="button"
                  onClick={() => setOpenDropdown(openDropdown === "pages" ? null : "pages")}
                  aria-expanded={openDropdown === "pages"}
                  aria-haspopup="true"
                  style={{ fontWeight: 600 }}
                  className={`relative flex h-[76px] items-center gap-2 px-3 text-[15px] font-semibold transition duration-300 after:absolute after:bottom-3 after:left-1/2 after:h-[2px] after:-translate-x-1/2 after:bg-brand-blue-dark after:transition-all hover:after:bg-brand-blue-dark xl:px-4 ${
                    openDropdown === "pages" || isInfoPageActive
                      ? "text-brand-blue-dark after:w-8 hover:text-brand-blue-dark"
                      : "text-brand-blue-dark after:w-0 hover:text-brand-blue-dark hover:after:w-7"
                  }`}
                >
                  Pages
                  <ChevronDown
                    size={17}
                    className={`transition-transform duration-300 ${
                      openDropdown === "pages" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openDropdown === "pages" && (
                  <div className="absolute left-0 top-full z-50 w-[210px] rounded-xl border border-[#e6d5b2] bg-[#fffdf7] p-2 shadow-[0_12px_28px_rgba(30,50,35,0.16)]">
                    {INFO_PAGES.map((page) => (
                      <NavLink
                        key={page.to}
                        to={page.to}
                        onClick={closeMenus}
                        className={({ isActive }) =>
                          `block rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                            isActive
                              ? "bg-brand-blue/10 text-brand-blue-dark hover:text-brand-blue-dark"
                              : "text-[#30271b] hover:bg-brand-blue/10 hover:text-brand-blue-dark"
                          }`
                        }
                      >
                        {page.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Desktop search and actions */}
            <div className="hidden shrink-0 items-center gap-3 lg:flex xl:gap-5">

              <div className="relative">
                <form
                  onSubmit={handleSearch}
                  className="flex w-[210px] items-center overflow-hidden rounded-full border border-brand-blue bg-white p-1 shadow-sm transition focus-within:ring-2 focus-within:ring-brand-orange/40 xl:w-[260px] 2xl:w-[300px]"
                >
                  <Search
                    size={20}
                    className="ml-2 shrink-0 text-brand-orange-light"
                  />

                  <input
                    type="search"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setSearchResults([]);
                      setSearchError(false);
                      setSearching(event.target.value.trim().length >= 2);
                    }}
                    placeholder="Search for jewellery..."
                    aria-label="Search jewellery"
                    aria-controls="desktop-product-search-results"
                    aria-autocomplete="list"
                    className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-xs text-brand-black outline-none placeholder:text-[#6b7280]"
                  />

                  <button
                    type="submit"
                    aria-label="Submit search"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brand-orange/70 bg-brand-blue-dark text-brand-orange-light transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark"
                  >
                    <Search size={20} />
                  </button>
                </form>
                {renderSearchResults("desktop-product-search-results")}
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    closeMenus();
                    setAddEnquiryOpen(true);
                  }}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-brand-orange/70 bg-brand-blue-dark px-4 text-sm font-semibold text-brand-orange-light shadow-sm transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark"
                >
                  <MessageCircle size={16} />
                  Add Enquiry
                </button>
              )}

              {/* Wishlist */}
              <button
                type="button"
                onClick={() => setWishlistOpen(true)}
                className="group relative flex min-w-[48px] flex-col items-center gap-1 text-brand-blue-dark transition"
                aria-label={`Wishlist, ${wishlistCount} items`}
              >
                <span className={iconCircleClass}>
                  <Heart size={21} />
                </span>
                {wishlistCount > 0 && (
                  <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-brand-black">
                    {wishlistCount}
                  </span>
                )}
                <span className="text-xs font-medium">Wishlist</span>
              </button>

             

              {/* Account */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen(!accountOpen)}
                  aria-expanded={accountOpen}
                  className="group flex min-w-[48px] flex-col items-center gap-1 text-brand-blue-dark transition"
                >
                  <span className={iconCircleClass}>
                    {user ? (
                      <span className="text-base font-semibold uppercase">
                        {profileName.trim().charAt(0) || "U"}
                      </span>
                    ) : (
                      <UserRound size={21} />
                    )}
                  </span>
                  <span className="max-w-20 truncate text-xs font-medium">
                    {user ? profileName : "Account"}
                  </span>
                </button>

                {accountOpen && (
                  <div className="absolute right-0 top-full z-50 mt-3 w-52 rounded-xl border border-brand-blue/20 bg-surface-canvas p-2 text-brand-blue-dark shadow-xl">
                    {user ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setAccountOpen(false);
                            navigate("/profile");
                          }}
                          className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-brand-blue-dark hover:bg-brand-blue/20"
                        >
                          My Profile
                        </button>

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setAccountOpen(false);
                              navigate("/admin");
                            }}
                            className="w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-brand-blue-dark hover:bg-brand-blue/20"
                          >
                            Admin Panel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-red-600 hover:bg-brand-blue/20"
                        >
                          <LogOut size={16} />
                          Logout
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          navigate("/login");
                        }}
                        className="w-full rounded-lg px-3 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
                        style={{
                          background: "linear-gradient(135deg, var(--brand-emerald) 0%, var(--brand-blue) 60%, var(--brand-forest) 100%)",
                        }}
                      >
                        Login / Register
                      </button>
                    )}
                  </div>
                )}
              </div>

            </div>

            {/* Mobile actions */}
            <div className="flex items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileSearchOpen((isOpen) => !isOpen)}
                aria-label={mobileSearchOpen ? "Close search" : "Open search"}
                aria-expanded={mobileSearchOpen}
                aria-controls="mobile-product-search"
                className="rounded-full border border-brand-blue-dark bg-brand-blue-dark p-2 text-brand-orange-light transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark"
              >
                <Search size={21} />
              </button>

              <button
                type="button"
                onClick={() => {
                  closeMenus();
                  setWishlistOpen(true);
                }}
                aria-label="Wishlist"
                className="relative rounded-full bg-brand-blue-dark p-2 text-brand-orange-light transition hover:bg-brand-orange-light hover:text-brand-blue-dark"
              >
                <Heart size={21} />
                {wishlistCount > 0 && (
                  <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-orange px-1 text-[9px] text-brand-black">
                    {wishlistCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
                className="rounded-full border border-brand-blue-dark bg-brand-blue-dark p-2 text-white transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark"
              >
                {mobileMenuOpen ? <X size={23} /> : <Menu size={23} />}
              </button>
            </div>
          </div>

          {/* Mobile search */}
          {mobileSearchOpen && (
            <div id="mobile-product-search" className="relative z-30 mb-3 lg:hidden">
              <form
                onSubmit={handleSearch}
                className="flex items-center overflow-hidden rounded-full border border-brand-blue bg-white p-1"
              >
                <Search size={19} className="ml-3 shrink-0 text-brand-orange-light" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setSearchResults([]);
                    setSearchError(false);
                    setSearching(event.target.value.trim().length >= 2);
                  }}
                  placeholder="Search for jewellery..."
                  aria-label="Search jewellery"
                  aria-controls="mobile-product-search-results"
                  aria-autocomplete="list"
                  className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-brand-black outline-none placeholder:text-[#6b7280]"
                />
                <button
                  type="submit"
                  aria-label="Submit search"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brand-orange/70 bg-brand-blue-dark text-brand-orange-light transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark"
                >
                  <Search size={18} />
                </button>
              </form>
              {renderSearchResults("mobile-product-search-results")}
            </div>
          )}

          {isAdmin && (
            <div className="mb-3 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  closeMenus();
                  setAddEnquiryOpen(true);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-brand-orange/70 bg-brand-blue-dark px-4 py-2.5 text-sm font-semibold text-brand-orange-light shadow-sm transition hover:border-brand-orange-light hover:bg-brand-orange-light hover:text-brand-blue-dark"
              >
                <MessageCircle size={17} />
                Add Enquiry
              </button>
            </div>
          )}

          {/* Mobile menu */}
          {mobileMenuOpen && (
            <div className="relative z-20 border-t border-brand-blue pb-5 pt-3 lg:hidden">

              <NavLink
                to="/"
                end
                onClick={closeMenus}
                className={({ isActive }) =>
                  `block rounded-lg px-4 py-3 text-sm font-semibold ${
                    isActive
                      ? "bg-brand-blue/10 text-brand-blue"
                      : "text-brand-black hover:bg-brand-blue/10 hover:text-brand-blue"
                  }`
                }
              >
                Home
              </NavLink>

              <NavLink
                to="/explore"
                onClick={closeMenus}
                className={({ isActive }) =>
                  `block rounded-lg px-4 py-3 text-sm font-semibold ${
                    isActive && !hasCollectionFilter
                      ? "bg-brand-blue/10 text-brand-blue"
                      : "text-brand-black hover:bg-brand-blue/10 hover:text-brand-blue"
                  }`
                }
              >
                Explore
              </NavLink>

              <button
                type="button"
                onClick={() =>
                  setOpenDropdown(
                    openDropdown === "categories" ? null : "categories"
                  )
                }
                className={`flex w-full items-center justify-between rounded-lg px-4 py-3 text-sm font-semibold hover:bg-brand-blue/10 hover:text-brand-blue ${
                  hasCategoryFilter ? "bg-brand-blue/10 text-brand-blue" : "text-brand-black"
                }`}
              >
                Category
                <ChevronDown
                  size={17}
                  className={`transition ${
                    openDropdown === "categories" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openDropdown === "categories" && (
                <div className="ml-4 border-l-2 border-brand-blue pl-3">
                  {categories.map((category) => (
                    <button
                      key={category.id || category.catId}
                      type="button"
                      onClick={() => handleCategoryClick(category)}
                      aria-current={isCategoryActive(category.name) ? "page" : undefined}
                      className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-brand-blue/10 hover:text-brand-blue-dark ${
                        isCategoryActive(category.name) ? "bg-brand-blue/10 font-semibold text-brand-blue-dark" : "text-brand-black/80"
                      }`}
                    >
                      {category.name}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  setOpenDropdown(
                    openDropdown === "metals" ? null : "metals"
                  )
                }
                className={`flex w-full items-center justify-between rounded-lg px-4 py-3 text-sm font-semibold hover:bg-brand-blue/10 hover:text-brand-blue ${
                  hasMetalFilter ? "bg-brand-blue/10 text-brand-blue" : "text-brand-black"
                }`}
              >
                Metal
                <ChevronDown
                  size={17}
                  className={`transition ${
                    openDropdown === "metals" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {openDropdown === "metals" && (
                <div className="ml-4 border-l-2 border-brand-blue pl-3">
                  {metals.map((metal) => (
                    <button
                      key={metal.id}
                      type="button"
                      onClick={() => handleMetalClick(metal.name)}
                      aria-current={isMetalActive(metal.name) ? "page" : undefined}
                      className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-brand-blue/10 hover:text-brand-blue-dark ${
                        isMetalActive(metal.name) ? "bg-brand-blue/10 font-semibold text-brand-blue-dark" : "text-brand-black/80"
                      }`}
                    >
                      {metal.name}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "pages" ? null : "pages")}
                aria-expanded={openDropdown === "pages"}
                className={`flex w-full items-center justify-between rounded-lg px-4 py-3 text-sm font-semibold hover:bg-brand-blue/10 hover:text-brand-blue ${
                  isInfoPageActive ? "bg-brand-blue/10 text-brand-blue" : "text-brand-black"
                }`}
              >
                Pages
                <ChevronDown
                  size={17}
                  className={`transition ${openDropdown === "pages" ? "rotate-180" : ""}`}
                />
              </button>

              {openDropdown === "pages" && (
                <div className="ml-4 border-l-2 border-brand-blue pl-3">
                  {INFO_PAGES.map((page) => (
                    <NavLink
                      key={page.to}
                      to={page.to}
                      onClick={closeMenus}
                      className={({ isActive }) =>
                        `block rounded-lg px-3 py-2.5 text-sm transition ${
                          isActive
                            ? "bg-brand-blue/10 font-semibold text-brand-blue-dark hover:text-brand-blue-dark"
                            : "text-brand-black/80 hover:bg-brand-blue/10 hover:text-brand-blue-dark"
                        }`
                      }
                    >
                      {page.label}
                    </NavLink>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  closeMenus();
                  navigate(user ? "/profile" : "/login");
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-brand-blue px-4 py-3 text-sm font-semibold text-white hover:bg-brand-orange hover:text-brand-black"
              >
                <UserRound size={17} />
                {user ? "My Account" : "Login / Register"}
              </button>

            </div>
          )}
        </PageContainer>

        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-brand-blue/30 via-brand-orange to-brand-blue/30" />
      </nav>
    </header>
    {addEnquiryOpen && (
      <React.Suspense fallback={<div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 text-sm text-white" role="status">Loading enquiry form…</div>}>
        <EnquiriesPopup
          isPopup
          initialProduct={enquiryProduct}
          isPublicEnquiry={Boolean(enquiryProduct)}
          onClose={() => {
            setAddEnquiryOpen(false);
            setEnquiryProduct(null);
          }}
        />
      </React.Suspense>
    )}
    <WishlistDrawer isOpen={wishlistOpen} onClose={() => setWishlistOpen(false)} />
    </>
  );
};

export default Navbar;
