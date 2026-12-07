import React from "react";

const Loader = () => (
  <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4f7fb] px-6 text-[#17324a]">
    <section className="relative flex w-full max-w-sm flex-col items-center px-8 py-12 text-center">
      <div className="relative mb-7 flex h-24 w-24 items-center justify-center">
        <span className="absolute inset-0 rounded-full border-2 border-[#dce5ef]" />
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#0571ba] border-r-[#f28900]" />
        <div className="flex h-[4.25rem] w-[4.25rem] items-center justify-center rounded-full bg-white p-2">
          <img src="/images/MS_Jewel.png" alt="MS Jewellery" className="h-full w-full object-contain" />
        </div>
      </div>

      <p className="font-serif text-2xl font-semibold tracking-wide text-[#17324a]">MS Jewellery</p>
      <p className="mt-2 text-sm text-[#647587]">A little sparkle is on its way.</p>

      <div className="mt-8 flex items-center gap-2" role="status" aria-label="Loading">
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#f28900]"
            style={{ animationDelay: `${dot * 0.16}s` }}
          />
        ))}
      </div>
    </section>
  </main>
);

export default Loader;
