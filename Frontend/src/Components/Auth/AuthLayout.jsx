import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { updatePageMetadata } from "../../utils/seoMetadata";
import { SHOP_NAME } from "../../utils/shopContact";

const AuthLayout = ({ image, imageAlt, title, description, children }) => {
  const { pathname } = useLocation();

  useEffect(() => {
    const isRegisterPage = pathname === "/register";
    updatePageMetadata({
      title: `${isRegisterPage ? "Create an Account" : "Sign In"} | ${SHOP_NAME}`,
      description: `${isRegisterPage ? "Create an account" : "Sign in"} to MS Jewellery online.`,
      robots: "noindex,nofollow",
    });
  }, [pathname]);

  return (
    <main className="relative isolate min-h-svh overflow-x-hidden bg-[#f3f6fb] font-sans text-brand-blue-dark selection:bg-brand-orange selection:text-brand-blue-dark">
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <img
        src={image}
        alt=""
        aria-hidden="true"
        className="h-full w-full object-cover opacity-80 blur-[1px]"
      />
      <div className="absolute inset-0 bg-[#f3f6fb]/45" />
    </div>
    <div className="relative z-10 grid min-h-svh lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      <aside className="relative hidden min-h-svh overflow-hidden bg-brand-blue-dark lg:block">
        <img
          src={image}
          alt={imageAlt}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-blue-dark via-brand-blue-dark/45 to-brand-blue-dark/10" />
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-orange-light via-brand-orange to-transparent" />
        <Link
          to="/"
          className="absolute left-8 top-8 inline-flex items-center gap-2 rounded-full border border-white/25 bg-brand-blue-dark/35 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md transition hover:border-brand-orange-light hover:text-brand-orange-light"
        >
          <span aria-hidden="true">←</span> Back to store
        </Link>
        <div className="absolute inset-x-0 bottom-0 p-8 pb-12 text-white sm:p-12 xl:p-16">
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.24em] text-brand-orange-light">
            MS Jewellery
          </p>
          <h1 className="max-w-xl font-serif text-4xl leading-tight drop-shadow-lg xl:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/80 sm:text-base">
            {description}
          </p>
          <div className="mt-7 flex items-center gap-3" aria-hidden="true">
            <span className="h-px w-10 bg-brand-orange-light" />
            <span className="text-sm text-brand-orange-light">✦</span>
            <span className="h-px w-10 bg-brand-orange-light" />
          </div>
        </div>
      </aside>

      <section className="relative flex min-h-svh items-center justify-center px-4 py-4 sm:px-8 lg:px-10 lg:py-0 xl:px-14">
        <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-brand-blue/10 blur-[90px]" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-64 w-64 rounded-full bg-brand-orange/10 blur-[90px]" />
        <div className="relative z-10 w-full min-w-0 max-w-xl">{children}</div>
      </section>
    </div>
    </main>
  );
};

export default AuthLayout;
