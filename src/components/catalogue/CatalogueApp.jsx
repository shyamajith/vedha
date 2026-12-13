'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, RefreshCw } from 'lucide-react';
import VedhaLogo from '@/components/shared/VedhaLogo';
import CategoryGrid from '@/components/catalogue/CategoryGrid';
import ProductGrid from '@/components/products/ProductGrid';
import ProductDetailDialog from '@/components/products/ProductDetailDialog';
import SelectionDrawerDialog from '@/components/selection/SelectionDrawerDialog';
import { useSelection } from '@/components/selection/SelectionContext';
import { fetchPublicCatalogueData } from '@/lib/inventory/service';

export default function CatalogueApp() {
  const { totalDesigns, totalUnits, syncWithInventory } = useSelection();

  // Catalogue navigation state: 'categories' | 'category_products' | 'search_results'
  const [screen, setScreen] = useState('categories');
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [activeProduct, setActiveProduct] = useState(null);
  const [selectionOpen, setSelectionOpen] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');

  // Data state
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [dataSource, setDataSource] = useState('loading');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const loadCatalogue = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const result = await fetchPublicCatalogueData();
      setCategories(result.categories);
      setProducts(result.products);
      setDataSource(result.source);
      syncWithInventory(result.products);
    } catch (err) {
      setLoadError(err?.message || 'Unable to load wholesale catalogue inventory.');
    } finally {
      setIsLoading(false);
    }
  }, [syncWithInventory]);

  useEffect(() => {
    loadCatalogue();
  }, [loadCatalogue]);

  const activeCategory = categories.find((c) => c.id === selectedCategoryId) || null;

  const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));

  const handleOpenCategory = (categoryId) => {
    setSelectedCategoryId(categoryId);
    setSearchQuery('');
    setAvailabilityFilter('all');
    setScreen('category_products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToCategories = () => {
    setScreen('categories');
    setSelectedCategoryId(null);
    setSearchQuery('');
    setAvailabilityFilter('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenGlobalSearch = () => {
    setSelectedCategoryId(null);
    setAvailabilityFilter('all');
    setScreen('search_results');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#12050D] text-[#F5EFE6]">
      {/* Persistent Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#210817] border-b border-[#C9A227]/35">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-5 min-w-0">
            <button
              type="button"
              onClick={handleBackToCategories}
              aria-label="VEDHA JEWELZ Wholesale Home"
              className="cursor-pointer shrink-0 flex items-center"
            >
              <VedhaLogo size="sm" />
            </button>

            <nav aria-label="Catalogue Breadcrumb" className="hidden sm:flex items-center gap-2 text-xs tracking-[0.16em] uppercase">
              <button
                type="button"
                onClick={handleBackToCategories}
                className={`cursor-pointer transition-colors ${
                  screen === 'categories'
                    ? 'text-[#C9A227] font-semibold'
                    : 'text-[#F5EFE6]/75 hover:text-[#F5EFE6]'
                }`}
              >
                Categories
              </button>
              {screen === 'category_products' && activeCategory && (
                <>
                  <span className="text-[#C9A227]/60">/</span>
                  <span className="text-[#C9A227] font-semibold truncate max-w-[220px]">
                    {activeCategory.name}
                  </span>
                </>
              )}
              {screen === 'search_results' && (
                <>
                  <span className="text-[#C9A227]/60">/</span>
                  <span className="text-[#C9A227] font-semibold">Search</span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={loadCatalogue}
              aria-label="Refresh live inventory"
              title="Refresh live inventory"
              className="h-12 w-12 inline-flex items-center justify-center border border-[#C9A227]/30 bg-[#12050D] text-[#F5EFE6]/80 hover:border-[#C9A227] hover:text-[#C9A227] transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? 'animate-spin text-[#C9A227]' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => setSelectionOpen(true)}
              className="min-h-[48px] px-4 sm:px-5 py-2.5 bg-[#F5EFE6] text-[#210817] border border-[#C9A227] text-xs font-bold tracking-[0.15em] uppercase hover:bg-[#FAF6F0] transition-colors inline-flex items-center gap-2.5 cursor-pointer"
            >
              <ClipboardList className="h-4 w-4 text-[#210817]" aria-hidden="true" />
              <span>Selected Designs</span>
              <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 bg-[#210817] text-[#F5EFE6] text-[11px] font-bold">
                {totalDesigns}
              </span>
              {totalUnits > 0 && (
                <span className="hidden md:inline text-[11px] font-medium text-[#210817]/70">
                  ({totalUnits} pcs)
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {dataSource === 'local-dev' && !isLoading && (
          <div className="bg-[#210817] border-b border-[#C9A227]/35 px-4 py-2 text-center text-xs text-[#F5EFE6]/80">
            <span className="font-semibold text-[#C9A227] uppercase tracking-[0.12em]">
              Temporary Local Development Mode:
            </span>{' '}
            Supabase environment variables are not configured yet. Inventory shown is local browser state only.
          </div>
        )}

        {isLoading ? (
          <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8 py-20 text-center">
            <p className="text-xs font-semibold tracking-[0.22em] uppercase text-[#C9A227]">
              VEDHA JEWELZ
            </p>
            <p className="mt-2 font-serif-display text-2xl text-[#F5EFE6]">
              Loading Wholesale Inventory...
            </p>
          </div>
        ) : loadError ? (
          <div className="mx-auto w-full max-w-[720px] px-4 py-16">
            <div className="bg-[#210817] border border-[#C9A227] p-8 text-center">
              <h1 className="font-serif-display text-2xl text-[#F5EFE6]">
                Inventory Connection Issue
              </h1>
              <p className="mt-2 text-sm text-[#F5EFE6]/80">{loadError}</p>
              <button
                type="button"
                onClick={loadCatalogue}
                className="mt-6 min-h-[48px] px-6 py-2.5 bg-[#C9A227] text-[#12050D] text-xs font-bold tracking-[0.16em] uppercase cursor-pointer"
              >
                Retry Loading
              </button>
            </div>
          </div>
        ) : screen === 'categories' ? (
          <CategoryGrid
            categories={categories}
            products={products}
            globalSearch={searchQuery}
            onGlobalSearchChange={setSearchQuery}
            onSelectCategory={handleOpenCategory}
            onOpenSearchResults={handleOpenGlobalSearch}
          />
        ) : (
          <ProductGrid
            category={activeCategory}
            categories={categories}
            products={products}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            availabilityFilter={availabilityFilter}
            onAvailabilityFilterChange={setAvailabilityFilter}
            isGlobalSearchMode={screen === 'search_results'}
            onBackToCategories={handleBackToCategories}
            onOpenProduct={(prod) => setActiveProduct(prod)}
          />
        )}
      </main>

      {/* Minimal Wholesale Footer (Discreet staff access) */}
      <footer className="border-t border-[#C9A227]/20 bg-[#12050D] py-5 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-[1360px] flex flex-wrap items-center justify-between gap-4 text-xs text-[#F5EFE6]/55">
          <span>VEDHA JEWELZ · Wholesale Digital Catalogue</span>
          <Link
            href="/admin"
            className="text-[#F5EFE6]/40 hover:text-[#C9A227] transition-colors tracking-[0.12em] uppercase text-[11px]"
          >
            Inventory Portal
          </Link>
        </div>
      </footer>

      {/* Individual Product Specification Dialog */}
      <ProductDetailDialog
        product={activeProduct}
        categoryName={activeProduct ? categoryNameMap.get(activeProduct.categoryId) || '' : ''}
        onClose={() => setActiveProduct(null)}
      />

      {/* Selection Basket & Excel Export Dialog */}
      <SelectionDrawerDialog
        open={selectionOpen}
        categories={categories}
        onClose={() => setSelectionOpen(false)}
        onInspectProduct={(prod) => setActiveProduct(prod)}
      />
    </div>
  );
}
