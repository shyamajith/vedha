'use client';

import { ArrowRight, Search } from 'lucide-react';
import VedhaLogo from '@/components/shared/VedhaLogo';
import { isProductAvailable } from '@/types/inventory';

export default function CategoryGrid({
  categories,
  products,
  globalSearch,
  onGlobalSearchChange,
  onSelectCategory,
  onOpenSearchResults,
}) {
  // Compute live counts and collect actual uploaded item thumbnails per category
  const statsByCategory = new Map();
  for (const cat of categories) {
    statsByCategory.set(cat.id, { available: 0, total: 0, previewImages: [] });
  }
  for (const prod of products) {
    if (!statsByCategory.has(prod.categoryId)) continue;
    const entry = statsByCategory.get(prod.categoryId);
    entry.total += 1;
    if (isProductAvailable(prod)) {
      entry.available += 1;
    }
    if (prod.cadImageUrl && entry.previewImages.length < 3) {
      entry.previewImages.push({ id: prod.id, url: prod.cadImageUrl, code: prod.designCode });
    }
  }

  const totalAvailableDesigns = products.filter((p) => isProductAvailable(p)).length;

  return (
    <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      {/* Prominent Brand Header on Warm Ivory Plinth */}
      <section
        aria-label="VEDHA JEWELZ Wholesale Identity"
        className="mb-8 sm:mb-10 bg-[#F5EFE6] text-[#210817] border border-[#C9A227]/50 px-6 py-8 sm:px-10 sm:py-10"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-6">
            <VedhaLogo size="lg" className="border-none px-0 py-0 bg-transparent" />
            <div className="border-t sm:border-t-0 sm:border-l border-[#C9A227]/45 pt-4 sm:pt-0 sm:pl-6">
              <p className="text-xs font-semibold tracking-[0.26em] uppercase text-[#C9A227] mb-1.5">
                WHOLESALE COLLECTION
              </p>
              <h1 className="font-serif-display text-3xl sm:text-4xl font-medium tracking-wide text-[#210817]">
                Wholesale Inventory Catalogue
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[#210817]/75">
                {categories.length} Categories · {totalAvailableDesigns}{' '}
                {totalAvailableDesigns === 1 ? 'Design Available' : 'Designs Available'}
              </p>
            </div>
          </div>

          <search className="w-full md:w-80 lg:w-96">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (globalSearch.trim()) onOpenSearchResults();
              }}
              className="flex flex-col gap-2"
            >
              <label
                htmlFor="global-design-search"
                className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#210817]/70"
              >
                Quick Design Lookup
              </label>
              <div className="flex">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#210817]/50"
                    aria-hidden="true"
                  />
                  <input
                    id="global-design-search"
                    type="search"
                    value={globalSearch}
                    onChange={(e) => onGlobalSearchChange(e.target.value)}
                    placeholder="Enter Design ID..."
                    className="h-12 w-full bg-[#FAF6F0] border border-[#210817]/25 pl-10 pr-3 text-sm text-[#210817] placeholder:text-[#210817]/45 focus:border-[#C9A227] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="h-12 px-5 bg-[#210817] text-[#F5EFE6] text-xs font-semibold tracking-[0.16em] uppercase border border-[#210817] hover:bg-[#471E37] transition-colors cursor-pointer"
                >
                  Find
                </button>
              </div>
            </form>
          </search>
        </div>
      </section>

      {/* Category Tiles Grid */}
      <section aria-label="Product Categories">
        <div className="mb-5 flex items-baseline justify-between border-b border-[#C9A227]/25 pb-3">
          <h2 className="font-serif-display text-2xl sm:text-3xl font-normal tracking-wide text-[#F5EFE6]">
            Select Category
          </h2>
          <span className="text-xs tracking-[0.18em] uppercase text-[#F5EFE6]/65">
            Tap to browse designs
          </span>
        </div>

        {categories.length === 0 ? (
          <div className="bg-[#210817] border border-[#C9A227]/30 px-6 py-14 text-center">
            <p className="font-serif-display text-2xl text-[#F5EFE6]">No Categories Active</p>
            <p className="mt-2 text-sm text-[#F5EFE6]/70">
              Categories configured in the inventory management panel will appear here.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 list-none p-0 m-0">
            {categories.map((cat, idx) => {
              const stats = statsByCategory.get(cat.id) || {
                available: 0,
                total: 0,
                previewImages: [],
              };
              const indexLabel = String(idx + 1).padStart(2, '0');
              const heroPreviewUrl = cat.imageUrl || stats.previewImages[0]?.url || null;

              return (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="group w-full h-full text-left bg-[#210817] border border-[#C9A227]/30 hover:border-[#C9A227] active:border-[#C9A227] transition-colors flex flex-col cursor-pointer"
                  >
                    {/* Category Placeholder / Live Item Preview */}
                    <div className="w-full aspect-[4/3] bg-white border-b border-[#C9A227]/25 flex items-center justify-center overflow-hidden">
                      {heroPreviewUrl ? (
                        <img
                          src={heroPreviewUrl}
                          alt={cat.name}
                          loading="lazy"
                          className="max-h-full max-w-full object-contain p-2 transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-[#FAF6F0] px-4 text-center">
                          <span className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#210817]/45">
                            {cat.name}
                          </span>
                          <span className="mt-1 text-[11px] text-[#210817]/40">
                            Awaiting Folder Upload
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[11px] font-semibold tracking-[0.22em] text-[#C9A227]">
                            {indexLabel}
                          </span>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 border ${
                              stats.available > 0
                                ? 'border-[#C9A227]/60 text-[#F5EFE6] bg-[#12050D]'
                                : 'border-[#F5EFE6]/20 text-[#F5EFE6]/60 bg-[#12050D]'
                            }`}
                          >
                            {stats.available} Available
                          </span>
                        </div>

                        <h3 className="font-serif-display text-2xl font-normal tracking-wide text-[#F5EFE6] group-hover:text-[#C9A227] transition-colors">
                          {cat.name}
                        </h3>
                      </div>

                      <div className="mt-4 pt-2.5 border-t border-[#F5EFE6]/10 flex items-center justify-between text-[11px] font-medium tracking-[0.16em] uppercase text-[#F5EFE6]/80 group-hover:text-[#C9A227]">
                        <span>View Designs</span>
                        <ArrowRight
                          className="h-4 w-4 text-[#C9A227] transition-transform group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
