'use client';

import { ArrowLeft, Check, Search } from 'lucide-react';
import ProductImage from '@/components/shared/ProductImage';
import {
  AVAILABILITY_LABELS,
  AVAILABILITY_STATUS,
  isProductAvailable,
} from '@/types/inventory';
import { useSelection } from '@/components/selection/SelectionContext';

const FILTER_OPTIONS = [
  { id: 'all', label: 'All Designs' },
  { id: AVAILABILITY_STATUS.AVAILABLE, label: 'Available' },
  { id: AVAILABILITY_STATUS.OUT_OF_STOCK, label: 'Out of Stock' },
];

export default function ProductGrid({
  category,
  categories,
  products,
  searchQuery,
  onSearchChange,
  availabilityFilter,
  onAvailabilityFilterChange,
  isGlobalSearchMode = false,
  onBackToCategories,
  onOpenProduct,
}) {
  const { getItemQuantity } = useSelection();
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredProducts = products.filter((product) => {
    if (!isGlobalSearchMode && category && product.categoryId !== category.id) {
      return false;
    }

    if (availabilityFilter !== 'all' && product.availabilityStatus !== availabilityFilter) {
      return false;
    }

    if (normalizedQuery) {
      const catName = (categoryMap.get(product.categoryId) || '').toLowerCase();
      const matchesCode = (product.designCode || '').toLowerCase().includes(normalizedQuery);
      const matchesCat = catName.includes(normalizedQuery);
      if (!matchesCode && !matchesCat) {
        return false;
      }
    }

    return true;
  });

  const headingTitle = isGlobalSearchMode
    ? 'Search Results'
    : category
      ? category.name
      : 'Designs';

  return (
    <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
      <div className="mb-6 flex flex-col gap-4 border-b border-[#C9A227]/25 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToCategories}
            className="inline-flex items-center gap-2.5 min-h-[48px] px-4 py-2 bg-[#210817] border border-[#C9A227]/40 text-xs font-semibold tracking-[0.18em] uppercase text-[#F5EFE6] hover:border-[#C9A227] hover:text-[#C9A227] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
            Back to Categories
          </button>

          <div className="text-right">
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#C9A227]">
              {isGlobalSearchMode ? 'ALL CATEGORIES' : 'CATEGORY INVENTORY'}
            </p>
            <h1 className="font-serif-display text-2xl sm:text-4xl font-normal tracking-wide text-[#F5EFE6]">
              {headingTitle}{' '}
              <span className="text-lg sm:text-xl text-[#F5EFE6]/60">
                ({filteredProducts.length})
              </span>
            </h1>
          </div>
        </div>

        <search className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F5EFE6]/50"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search by Design ID..."
              aria-label="Search products by Design ID"
              className="h-12 w-full bg-[#210817] border border-[#C9A227]/35 pl-10 pr-4 text-sm text-[#F5EFE6] placeholder:text-[#F5EFE6]/45 focus:border-[#C9A227] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Availability filter">
            {FILTER_OPTIONS.map((opt) => {
              const active = availabilityFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onAvailabilityFilterChange(opt.id)}
                  aria-pressed={active}
                  className={`min-h-[44px] px-4 py-2 text-xs font-semibold tracking-[0.14em] uppercase border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C9A227] text-[#12050D] border-[#C9A227]'
                      : 'bg-[#210817] text-[#F5EFE6]/85 border-[#C9A227]/30 hover:border-[#C9A227]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </search>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="bg-[#210817] border border-[#C9A227]/30 px-6 py-16 text-center">
          <p className="font-serif-display text-2xl sm:text-3xl text-[#F5EFE6]">
            {normalizedQuery || availabilityFilter !== 'all'
              ? 'No Matching Designs Found'
              : `No Designs Recorded in ${category?.name || 'This Category'} Yet`}
          </p>
          <p className="mt-2 mx-auto max-w-md text-sm text-[#F5EFE6]/70">
            {normalizedQuery || availabilityFilter !== 'all'
              ? 'Adjust your Design ID search or availability filter.'
              : 'Images uploaded to this category will appear here automatically.'}
          </p>
          {(normalizedQuery || availabilityFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onAvailabilityFilterChange('all');
              }}
              className="mt-6 min-h-[44px] px-5 py-2 border border-[#C9A227] text-xs font-semibold tracking-[0.16em] uppercase text-[#C9A227] hover:bg-[#C9A227] hover:text-[#12050D] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 list-none p-0 m-0">
          {filteredProducts.map((product) => {
            const selectedQty = getItemQuantity(product.id);
            const isAvailable = isProductAvailable(product);
            const statusLabel =
              AVAILABILITY_LABELS[product.availabilityStatus] || product.availabilityStatus;

            return (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => onOpenProduct(product)}
                  className="group w-full h-full text-left bg-[#F5EFE6] text-[#210817] border border-[#C9A227]/45 hover:border-[#C9A227] transition-colors flex flex-col cursor-pointer"
                >
                  {/* Full Product / CAD Sheet Image (uncropped, specs readable on image) */}
                  <div className="relative w-full aspect-[4/3] bg-white border-b border-[#DFD5C5] overflow-hidden">
                    <ProductImage
                      src={product.cadImageUrl}
                      alt={`${product.designCode} product sheet`}
                      designCode={product.designCode}
                      label="Image Pending"
                      className="bg-white"
                    />

                    {selectedQty > 0 && (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] px-2.5 py-1 text-[11px] font-semibold tracking-[0.12em] uppercase">
                        <Check className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden="true" />
                        Selected ({selectedQty})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base sm:text-lg font-bold tracking-[0.06em] text-[#210817] group-hover:text-[#471E37]">
                          {product.designCode}
                        </h2>
                        {!isAvailable && (
                          <span className="shrink-0 text-[11px] font-semibold tracking-[0.08em] uppercase px-2 py-0.5 border bg-[#F5EFE6] text-[#210817]/65 border-[#210817]/25">
                            {statusLabel}
                          </span>
                        )}
                      </div>

                      {isGlobalSearchMode && (
                        <p className="mt-1 text-xs font-medium tracking-[0.12em] uppercase text-[#C9A227]">
                          {categoryMap.get(product.categoryId) || ''}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#DFD5C5] flex items-center justify-between text-[11px] font-semibold tracking-[0.16em] uppercase text-[#210817]/80 group-hover:text-[#210817]">
                      <span>View &amp; Select</span>
                      <span className="text-[#C9A227]">→</span>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
