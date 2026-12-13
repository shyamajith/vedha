'use client';

import { useEffect, useRef, useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import { AVAILABILITY_STATUS } from '@/types/inventory';
import { deleteCatalogueImageByUrl, uploadCatalogueImage } from '@/lib/supabase/storage';
import {
  createProduct,
  deriveDesignCodeFromFilename,
  updateProduct,
} from '@/lib/inventory/service';

function buildInitialState(product, categories) {
  return {
    designCode: product?.designCode || '',
    categoryId: product?.categoryId || categories[0]?.id || '',
    cadImageUrl: product?.cadImageUrl || '',
    availabilityStatus: product?.availabilityStatus || AVAILABILITY_STATUS.AVAILABLE,
  };
}

export default function ProductFormModal({ open, product, categories, onClose, onSaved }) {
  const dialogRef = useRef(null);
  const isEditing = Boolean(product?.id);

  const [form, setForm] = useState(() => buildInitialState(product, categories));
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setForm(buildInitialState(product, categories));
      setErrorMsg('');
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, product, categories]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleImageUpload = async (file) => {
    if (!file) return;
    setIsUploading(true);
    setErrorMsg('');

    try {
      const previousUrl = form.cadImageUrl;
      const uploadResult = await uploadCatalogueImage(file, 'cad');

      if (previousUrl && previousUrl !== uploadResult.url) {
        await deleteCatalogueImageByUrl(previousUrl).catch(() => {});
      }

      const derivedCode = deriveDesignCodeFromFilename(file.name);
      setForm((prev) => ({
        ...prev,
        cadImageUrl: uploadResult.url,
        designCode: prev.designCode || derivedCode,
      }));
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to upload image.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveImage = async () => {
    const current = form.cadImageUrl;
    setField('cadImageUrl', '');
    if (current) {
      await deleteCatalogueImageByUrl(current).catch(() => {});
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSaving(true);
    try {
      const saved = isEditing
        ? await updateProduct(product.id, form)
        : await createProduct(form);
      onSaved(saved);
      dialogRef.current?.close();
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to save product.');
    } finally {
      setIsSaving(false);
    }
  };

  const inputCls =
    'h-11 w-full bg-[#FAF6F0] border border-[#210817]/25 px-3 text-sm text-[#210817] focus:border-[#C9A227] focus:outline-none';
  const labelCls =
    'block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1';

  return (
    <dialog
      ref={dialogRef}
      closedby="closerequest"
      aria-labelledby="product-form-title"
      className="w-[min(94vw,640px)] max-h-[88dvh] bg-[#F5EFE6] text-[#210817] border border-[#C9A227] shadow-2xl overflow-hidden"
    >
      {open ? (
        <>
          <header className="flex items-center justify-between gap-4 bg-[#210817] text-[#F5EFE6] px-5 py-3.5 border-b border-[#C9A227]/45 shrink-0">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#C9A227]">
                INVENTORY DESIGN
              </p>
              <h1 id="product-form-title" className="font-serif-display text-2xl text-[#F5EFE6]">
                {isEditing ? `Edit Design — ${product.designCode}` : 'Add Design'}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close product form"
              className="h-10 w-10 inline-flex items-center justify-center border border-[#C9A227]/45 bg-[#12050D] text-[#F5EFE6] hover:border-[#C9A227] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto ivory-scroll p-5 space-y-5">
            {errorMsg && (
              <div role="alert" className="bg-[#210817] text-[#F5EFE6] border border-[#C9A227] p-3 text-sm">
                {errorMsg}
              </div>
            )}

            <section className="bg-[#FAF6F0] border border-[#DFD5C5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-[0.16em] uppercase text-[#210817]">
                  Product Image
                </span>
                {form.cadImageUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="text-xs text-[#210817]/70 hover:text-[#210817] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>

              {form.cadImageUrl ? (
                <div className="h-52 w-full bg-white border border-[#DFD5C5] flex items-center justify-center p-2">
                  <img
                    src={form.cadImageUrl}
                    alt="Product preview"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              ) : (
                <div className="h-36 w-full bg-[#F5EFE6] border border-dashed border-[#210817]/30 flex items-center justify-center text-xs text-[#210817]/60">
                  Upload product image
                </div>
              )}

              <label className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.14em] uppercase cursor-pointer hover:bg-[#471E37]">
                <Upload className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
                {isUploading
                  ? 'Uploading...'
                  : form.cadImageUrl
                    ? 'Replace Image'
                    : 'Upload Image'}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={isUploading}
                  onChange={(e) => handleImageUpload(e.target.files?.[0])}
                />
              </label>
            </section>

            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="prod-design-code" className={labelCls}>
                  Design ID *
                </label>
                <input
                  id="prod-design-code"
                  type="text"
                  required
                  value={form.designCode}
                  onChange={(e) => setField('designCode', e.target.value)}
                  placeholder="e.g. VJ-101"
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="prod-category" className={labelCls}>
                  Category *
                </label>
                <select
                  id="prod-category"
                  required
                  value={form.categoryId}
                  onChange={(e) => setField('categoryId', e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prod-status" className={labelCls}>
                  Availability
                </label>
                <select
                  id="prod-status"
                  value={form.availabilityStatus}
                  onChange={(e) => setField('availabilityStatus', e.target.value)}
                  className={inputCls}
                >
                  <option value={AVAILABILITY_STATUS.AVAILABLE}>Available</option>
                  <option value={AVAILABILITY_STATUS.OUT_OF_STOCK}>Out of Stock</option>
                  <option value={AVAILABILITY_STATUS.ARCHIVED}>Archived</option>
                </select>
              </div>
            </section>

            <footer className="pt-3 border-t border-[#DFD5C5] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="min-h-[44px] px-5 py-2 border border-[#210817]/30 text-xs font-semibold tracking-[0.16em] uppercase text-[#210817] hover:bg-[#DFD5C5]/60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || isUploading}
                className="min-h-[44px] px-6 py-2 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#471E37] disabled:opacity-60 cursor-pointer"
              >
                {isSaving ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Design'}
              </button>
            </footer>
          </form>
        </>
      ) : null}
    </dialog>
  );
}
