'use client';

import { useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  FolderUp,
  Layers,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import ProductImage from '@/components/shared/ProductImage';
import { AVAILABILITY_LABELS, AVAILABILITY_STATUS, isProductAvailable } from '@/types/inventory';
import {
  applyFolderStockUpdate,
  deleteProduct,
  deriveDesignCodeFromFilename,
  updateProductAvailability,
} from '@/lib/inventory/service';
import { deleteCatalogueImageByUrl, uploadCatalogueImage } from '@/lib/supabase/storage';

export default function AdminStockUpdateView({
  categories,
  products,
  initialMode = 'current',
  onAddProduct,
  onEditProduct,
  onRefresh,
}) {
  // Strictly 2 options: 'current' (1. Current Stock) | 'folder' (2. Update with New Folder)
  const [mode, setMode] = useState(initialMode);

  // Option 1: Current Stock state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [stockError, setStockError] = useState('');

  // Option 2: Separate Per-Category Folder Upload state
  const [replaceMode, setReplaceMode] = useState('uploaded_categories');
  const [batchRows, setBatchRows] = useState([]);
  const [activeUploadCatId, setActiveUploadCatId] = useState(null);
  const [processProgress, setProcessProgress] = useState({ total: 0, done: 0, active: false });
  const [batchMessage, setBatchMessage] = useState('');
  const [batchError, setBatchError] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem('vedha_staged_folder_rows_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setBatchRows(parsed);
        }
      }
    } catch {
      // Ignore corrupt draft
    }
  }, []);

  useEffect(() => {
    try {
      if (batchRows.length > 0) {
        window.sessionStorage.setItem('vedha_staged_folder_rows_v3', JSON.stringify(batchRows));
      } else {
        window.sessionStorage.removeItem('vedha_staged_folder_rows_v3');
      }
    } catch {
      // Ignore storage quota issues
    }
  }, [batchRows]);

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const query = searchQuery.trim().toLowerCase();

  const currentStockItems = products.filter((p) => {
    if (!showArchived && p.availabilityStatus === AVAILABILITY_STATUS.ARCHIVED) return false;
    if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
    if (query && !(p.designCode || '').toLowerCase().includes(query)) return false;
    return true;
  });

  const handleToggleAvailability = async (product) => {
    setBusyId(product.id);
    setStockError('');
    try {
      const nextStatus = isProductAvailable(product)
        ? AVAILABILITY_STATUS.OUT_OF_STOCK
        : AVAILABILITY_STATUS.AVAILABLE;
      await updateProductAvailability(product.id, nextStatus);
      await onRefresh();
    } catch (err) {
      setStockError(err?.message || 'Failed to toggle availability.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete design "${product.designCode}" permanently?`)) return;
    setBusyId(product.id);
    setStockError('');
    try {
      await deleteProduct(product.id);
      if (product.cadImageUrl) {
        await deleteCatalogueImageByUrl(product.cadImageUrl).catch(() => {});
      }
      await onRefresh();
    } catch (err) {
      setStockError(err?.message || 'Failed to delete product.');
    } finally {
      setBusyId(null);
    }
  };

  /**
   * Direct parallel upload of all images in a category folder.
   */
  const handleCategoryFolderSelected = async (categoryId, inputEl) => {
    const rawFiles = Array.from(inputEl?.files || []);
    if (inputEl) inputEl.value = '';

    const imageFiles = rawFiles.filter(
      (f) =>
        (f.type || '').startsWith('image/') ||
        /\.(jpe?g|png|webp|avif)$/i.test(f.name || '')
    );
    const catName = categoryMap.get(categoryId) || 'Category';

    if (imageFiles.length === 0) {
      setBatchError(`No image files found in the selected ${catName} folder.`);
      return;
    }

    setBatchError('');
    setBatchMessage('');
    setActiveUploadCatId(categoryId);
    setProcessProgress({ total: imageFiles.length, done: 0, active: true });

    try {
      const uploadedRows = new Array(imageFiles.length);
      let uploadedDone = 0;
      let cursor = 0;

      const worker = async () => {
        while (cursor < imageFiles.length) {
          const idx = cursor;
          cursor += 1;
          const file = imageFiles[idx];
          const derivedCode = deriveDesignCodeFromFilename(file.name);

          try {
            const uploadRes = await uploadCatalogueImage(file, 'cad');
            uploadedRows[idx] = {
              tempKey: `${categoryId}-${Date.now()}-${idx}-${file.name}`,
              fileName: file.name,
              cadImageUrl: uploadRes.url,
              designCode: derivedCode,
              categoryId,
              availabilityStatus: AVAILABILITY_STATUS.AVAILABLE,
            };
          } catch (err) {
            uploadedRows[idx] = {
              tempKey: `${categoryId}-${Date.now()}-${idx}-${file.name}`,
              fileName: file.name,
              cadImageUrl: '',
              designCode: derivedCode,
              categoryId,
              availabilityStatus: AVAILABILITY_STATUS.AVAILABLE,
              error: err?.message || 'Upload failed',
            };
          }

          uploadedDone += 1;
          setProcessProgress({ total: imageFiles.length, done: uploadedDone, active: true });
        }
      };

      await Promise.all(Array.from({ length: Math.min(4, imageFiles.length) }, () => worker()));

      const validNewRows = uploadedRows.filter(Boolean);
      const errorCount = validNewRows.filter((r) => Boolean(r.error)).length;

      setBatchRows((prev) => [
        ...prev.filter((r) => r.categoryId !== categoryId),
        ...validNewRows,
      ]);

      setBatchMessage(
        `${catName}: Uploaded ${validNewRows.length - errorCount} of ${validNewRows.length} images${errorCount > 0 ? ` (${errorCount} failed)` : ''}. Click Publish to make them live.`
      );
    } catch (err) {
      setBatchError(err?.message || `Failed to upload ${catName} folder.`);
    } finally {
      setProcessProgress((prev) => ({ ...prev, active: false }));
      setActiveUploadCatId(null);
    }
  };

  const updateBatchCell = (tempKey, key, value) => {
    setBatchRows((prev) =>
      prev.map((row) => (row.tempKey === tempKey ? { ...row, [key]: value } : row))
    );
  };

  const removeBatchRow = (tempKey) => {
    setBatchRows((prev) => prev.filter((row) => row.tempKey !== tempKey));
  };

  const clearCategoryBatch = (categoryId) => {
    setBatchRows((prev) => prev.filter((row) => row.categoryId !== categoryId));
  };

  const handlePublishBatch = async () => {
    const validRows = batchRows.filter((r) => !r.error && r.designCode && r.categoryId);
    if (validRows.length === 0) {
      setBatchError('No valid rows ready to publish.');
      return;
    }

    setIsPublishing(true);
    setBatchError('');
    try {
      const { publishedCount } = await applyFolderStockUpdate(validRows, {
        replaceMode,
      });
      setBatchRows([]);
      setBatchMessage(`Published ${publishedCount} designs to the live catalogue.`);
      await onRefresh();
      setMode('current');
    } catch (err) {
      setBatchError(err?.message || 'Failed to publish folder stock.');
    } finally {
      setIsPublishing(false);
    }
  };

  const cellInputCls =
    'h-9 w-full bg-[#FAF6F0] border border-[#210817]/25 px-2.5 text-xs text-[#210817] focus:border-[#C9A227] focus:outline-none';

  const activeByCategory = new Map();
  for (const p of products) {
    if (p.availabilityStatus === AVAILABILITY_STATUS.ARCHIVED) continue;
    activeByCategory.set(p.categoryId, (activeByCategory.get(p.categoryId) || 0) + 1);
  }

  const stagedByCategory = new Map();
  for (const r of batchRows) {
    stagedByCategory.set(r.categoryId, (stagedByCategory.get(r.categoryId) || 0) + 1);
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#C9A227]/30 pb-5 space-y-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#C9A227]">
            DAILY INVENTORY CONTROL
          </p>
          <h1 className="font-serif-display text-3xl text-[#F5EFE6]">Update Stock</h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'current'}
            onClick={() => setMode('current')}
            className={`min-h-[56px] px-5 py-3 border text-left flex items-center gap-3 cursor-pointer transition-colors ${
              mode === 'current'
                ? 'bg-[#C9A227] text-[#12050D] border-[#C9A227]'
                : 'bg-[#210817] text-[#F5EFE6] border-[#C9A227]/35 hover:border-[#C9A227]'
            }`}
          >
            <Layers className="h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold tracking-[0.14em] uppercase">
                1. Current Stock
              </div>
              <div className="text-[11px] opacity-80">
                View, search &amp; manage live designs
              </div>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'folder'}
            onClick={() => setMode('folder')}
            className={`min-h-[56px] px-5 py-3 border text-left flex items-center gap-3 cursor-pointer transition-colors ${
              mode === 'folder'
                ? 'bg-[#C9A227] text-[#12050D] border-[#C9A227]'
                : 'bg-[#210817] text-[#F5EFE6] border-[#C9A227]/35 hover:border-[#C9A227]'
            }`}
          >
            <FolderUp className="h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold tracking-[0.14em] uppercase">
                2. Update with New Folder
              </div>
              <div className="text-[11px] opacity-80">
                Upload separate category folders directly
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* ====================================================================
          OPTION 1: CURRENT STOCK
         ==================================================================== */}
      {mode === 'current' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#F5EFE6]/50"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Design ID..."
                  className="h-11 w-full bg-[#210817] border border-[#C9A227]/35 pl-10 pr-3 text-sm text-[#F5EFE6] placeholder:text-[#F5EFE6]/45"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="h-11 bg-[#210817] border border-[#C9A227]/35 px-3 text-sm text-[#F5EFE6]"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-2 text-xs text-[#F5EFE6]/75 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="h-4 w-4 accent-[#C9A227]"
                />
                Show Archived
              </label>
            </div>

            <button
              type="button"
              onClick={onAddProduct}
              className="min-h-[44px] px-4 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#471E37] inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
              Add Single Design
            </button>
          </div>

          {stockError && (
            <div role="alert" className="bg-[#210817] border border-[#C9A227] p-3 text-sm">
              {stockError}
            </div>
          )}

          <div className="bg-[#F5EFE6] text-[#210817] border border-[#C9A227]/50 overflow-x-auto">
            {currentStockItems.length === 0 ? (
              <div className="px-6 py-14 text-center space-y-3">
                <p className="font-serif-display text-2xl text-[#210817]">
                  No Active Designs
                </p>
                <p className="text-sm text-[#210817]/70">
                  Switch to <strong>2. Update with New Folder</strong> to upload category folders.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#FAF6F0] border-b border-[#DFD5C5] text-[11px] font-bold tracking-[0.12em] uppercase text-[#210817]/75">
                    <th className="py-3 px-4">Image</th>
                    <th className="py-3 px-4">Design ID</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {currentStockItems.map((product) => {
                    const isAvailable = isProductAvailable(product);

                    return (
                      <tr
                        key={product.id}
                        className="border-b border-[#DFD5C5]/75 hover:bg-[#FAF6F0]"
                      >
                        <td className="py-2.5 px-4">
                          <div className="h-16 w-20 border border-[#DFD5C5] bg-white overflow-hidden">
                            <ProductImage
                              src={product.cadImageUrl}
                              alt={product.designCode}
                              designCode={product.designCode}
                              className="bg-white"
                            />
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-bold">{product.designCode}</td>
                        <td className="py-2.5 px-4 text-xs uppercase tracking-[0.06em]">
                          {categoryMap.get(product.categoryId) || '—'}
                        </td>
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => handleToggleAvailability(product)}
                            disabled={busyId === product.id}
                            className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider border cursor-pointer ${
                              isAvailable
                                ? 'bg-[#210817] text-[#F5EFE6] border-[#210817]'
                                : 'bg-transparent text-[#210817]/65 border-[#210817]/30'
                            }`}
                          >
                            {AVAILABILITY_LABELS[product.availabilityStatus] ||
                              product.availabilityStatus}
                          </button>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onEditProduct(product)}
                              aria-label={`Edit ${product.designCode}`}
                              className="h-9 px-3 border border-[#210817]/30 text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#210817] hover:text-[#F5EFE6] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(product)}
                              aria-label={`Delete ${product.designCode}`}
                              className="h-9 px-2.5 border border-[#210817]/25 text-xs hover:bg-[#210817] hover:text-[#F5EFE6] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          OPTION 2: UPDATE WITH NEW FOLDER (SEPARATE PER-CATEGORY UPLOADERS)
         ==================================================================== */}
      {mode === 'folder' && (
        <div className="space-y-6">
          <div className="bg-[#F5EFE6] text-[#210817] border border-[#C9A227] p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#DFD5C5] pb-4">
              <h2 className="font-serif-display text-2xl text-[#210817]">
                Upload Separate Category Folders
              </h2>
              <p className="text-xs text-[#210817]/75 mt-1">
                Upload a folder of product images for each category. Filenames become Design IDs (e.g. <code>VJ-104.jpg</code>), and each image displays directly in the catalogue.
              </p>
            </div>

            <div className="max-w-lg">
              <label
                htmlFor="folder-replace-mode"
                className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1"
              >
                Replacement Behavior on Publish
              </label>
              <select
                id="folder-replace-mode"
                value={replaceMode}
                onChange={(e) => setReplaceMode(e.target.value)}
                className="h-11 w-full bg-[#FAF6F0] border border-[#210817]/25 px-3 text-sm text-[#210817]"
              >
                <option value="uploaded_categories">
                  Replace active stock in uploaded categories only (Recommended)
                </option>
                <option value="all_active">
                  Replace ALL active stock across all categories
                </option>
                <option value="merge">Add / update without archiving existing stock</option>
              </select>
            </div>

            {processProgress.active && (
              <div className="bg-[#FAF6F0] border border-[#C9A227] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>
                    Uploading {categoryMap.get(activeUploadCatId) || 'category'} images...
                  </span>
                  <span>
                    {processProgress.done} / {processProgress.total}
                  </span>
                </div>
                <div className="h-2 w-full bg-[#DFD5C5]">
                  <div
                    className="h-full bg-[#210817] transition-all"
                    style={{
                      width: `${Math.round(
                        (processProgress.done / Math.max(1, processProgress.total)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {batchError && (
              <div role="alert" className="bg-[#210817] text-[#F5EFE6] border border-[#C9A227] p-3.5 text-sm">
                {batchError}
              </div>
            )}

            {batchMessage && (
              <div className="bg-[#FAF6F0] border border-[#C9A227] p-3.5 text-sm text-[#210817]">
                {batchMessage}
              </div>
            )}

            {batchRows.length > 0 && !processProgress.active && (
              <div className="bg-[#210817] text-[#F5EFE6] border border-[#C9A227] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm">
                  <strong className="text-[#C9A227]">{batchRows.length} designs staged</strong> — review below or publish immediately.
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setBatchRows([])}
                    className="min-h-[42px] px-4 border border-[#F5EFE6]/30 text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                  >
                    Clear Staged
                  </button>
                  <button
                    type="button"
                    onClick={handlePublishBatch}
                    disabled={isPublishing}
                    className="min-h-[44px] px-6 bg-[#C9A227] text-[#12050D] text-xs font-bold tracking-[0.16em] uppercase hover:bg-[#d9b23a] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    {isPublishing ? 'Publishing...' : `Publish ${batchRows.length} Designs`}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 8 Separate Category Folder Upload Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat) => {
              const liveCount = activeByCategory.get(cat.id) || 0;
              const stagedCount = stagedByCategory.get(cat.id) || 0;
              const isThisUploading = processProgress.active && activeUploadCatId === cat.id;

              return (
                <div
                  key={cat.id}
                  className={`bg-[#F5EFE6] text-[#210817] border p-4 flex flex-col justify-between gap-4 ${
                    stagedCount > 0 ? 'border-[#C9A227] ring-1 ring-[#C9A227]' : 'border-[#C9A227]/45'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif-display text-xl font-medium text-[#210817]">
                        {cat.name}
                      </h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 border border-[#210817]/25 bg-[#FAF6F0]">
                        Live: {liveCount}
                      </span>
                    </div>

                    {stagedCount > 0 ? (
                      <div className="mt-2 flex items-center justify-between text-xs font-semibold text-[#210817]">
                        <span className="inline-flex items-center gap-1 text-[#210817]">
                          <Check className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden="true" />
                          {stagedCount} staged
                        </span>
                        <button
                          type="button"
                          onClick={() => clearCategoryBatch(cat.id)}
                          className="text-[11px] underline text-[#210817]/65 hover:text-[#210817] cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[#210817]/60">No folder loaded yet</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="min-h-[42px] w-full px-3 py-2 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-[11px] font-semibold tracking-[0.14em] uppercase hover:bg-[#471E37] inline-flex items-center justify-center gap-2 cursor-pointer">
                      <FolderUp className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden="true" />
                      {isThisUploading ? 'Uploading...' : `Upload ${cat.name} Folder`}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        webkitdirectory=""
                        directory=""
                        className="sr-only"
                        disabled={processProgress.active}
                        onChange={(e) => handleCategoryFolderSelected(cat.id, e.target)}
                      />
                    </label>

                    <label className="min-h-[38px] w-full px-3 py-1.5 bg-[#FAF6F0] text-[#210817] border border-[#210817]/25 text-[11px] font-semibold tracking-[0.12em] uppercase hover:border-[#210817] inline-flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden="true" />
                      Select Multiple Images
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="sr-only"
                        disabled={processProgress.active}
                        onChange={(e) => handleCategoryFolderSelected(cat.id, e.target)}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Simple Staged Review Table */}
          {batchRows.length > 0 && (
            <div className="bg-[#F5EFE6] text-[#210817] border border-[#C9A227] space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-serif-display text-2xl">
                  Review Staged Designs ({batchRows.length})
                </h3>
                <button
                  type="button"
                  onClick={handlePublishBatch}
                  disabled={isPublishing || processProgress.active}
                  className="min-h-[48px] px-6 py-2.5 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#471E37] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
                >
                  <Check className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
                  {isPublishing ? 'Publishing...' : `Publish ${batchRows.length} Designs to Catalogue`}
                </button>
              </div>

              <div className="overflow-x-auto border border-[#DFD5C5]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF6F0] border-b border-[#DFD5C5] text-[10px] font-bold tracking-[0.12em] uppercase text-[#210817]/75">
                      <th className="py-2.5 px-3">Image</th>
                      <th className="py-2.5 px-3">Design ID</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchRows.map((row) => (
                      <tr key={row.tempKey} className="border-b border-[#DFD5C5] bg-white">
                        <td className="p-2">
                          {row.cadImageUrl ? (
                            <img
                              src={row.cadImageUrl}
                              alt={row.designCode}
                              className="h-14 w-16 object-contain border border-[#DFD5C5]"
                            />
                          ) : (
                            <span className="text-[10px] text-red-700">{row.error || 'Failed'}</span>
                          )}
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.designCode}
                            onChange={(e) => updateBatchCell(row.tempKey, 'designCode', e.target.value)}
                            className={`${cellInputCls} font-bold max-w-[200px]`}
                          />
                        </td>
                        <td className="p-2">
                          <select
                            value={row.categoryId}
                            onChange={(e) => updateBatchCell(row.tempKey, 'categoryId', e.target.value)}
                            className={`${cellInputCls} max-w-[180px]`}
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeBatchRow(row.tempKey)}
                            aria-label={`Remove ${row.fileName}`}
                            className="h-9 w-9 inline-flex items-center justify-center border border-[#210817]/20 hover:bg-[#210817] hover:text-[#F5EFE6] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
