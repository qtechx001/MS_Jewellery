
import React from "react";
import {
  Gem,
  Headset,
  Sparkles,
} from "lucide-react";
import PageContainer from "./PageContainer";

const Header = () => {
  return (
    <header className="top-brand-header relative hidden overflow-hidden border-b md:block">

      <PageContainer className="relative px-4 sm:px-5 lg:px-[3%]">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-2 py-1 text-[9px] font-semibold tracking-[0.1em] sm:text-[10px]">

          <div className="top-brand-header__light hidden items-center gap-2 lg:flex">
            <Gem size={15} strokeWidth={1.7} className="top-brand-header__orange" />
            <span>FIND YOUR SIGNATURE STYLE</span>
          </div>

          <div className="flex flex-1 items-center justify-center gap-4 sm:gap-6">

            <span className="flex shrink-0 items-center gap-2 transition-colors duration-300 hover:text-brand-orange">
              <Gem size={16} className="top-brand-header__orange" />
              <span>TIMELESS DESIGNS</span>
            </span>

            <span className="top-brand-header__divider hidden h-4 w-px sm:block" />

            <span className="hidden items-center gap-2 transition-colors duration-300 hover:text-brand-orange sm:flex">
              <Sparkles size={16} className="top-brand-header__orange" />
              <span>MADE FOR EVERY MOMENT</span>
            </span>

            <span className="top-brand-header__divider hidden h-4 w-px md:block" />

            <span className="hidden items-center gap-2 transition-colors duration-300 hover:text-brand-orange md:flex">
              <Headset size={16} className="top-brand-header__orange" />
              <span>PERSONAL SERVICE</span>
            </span>

          </div>

          <div className="top-brand-header__light hidden items-center gap-2 xl:flex">
            <span aria-hidden="true" className="top-brand-header__orange text-base">❧</span>
            <span>JEWELLERY THAT TELLS YOUR STORY</span>
            <span aria-hidden="true" className="top-brand-header__orange text-base">❧</span>
          </div>

        </div>
      </PageContainer>

      <div
        aria-hidden="true"
        className="top-brand-header__rule h-[2px]"
      />
    </header>
  );
};

export default Header;
