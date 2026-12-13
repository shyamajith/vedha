'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, MessageSquarePlus, Minus, Plus, X } from 'lucide-react';
import ProductImage from '@/components/shared/ProductImage';
import {
  AVAILABILITY_LABELS,
  isProductAvailable,
} from '@/types/inventory';
import { useSelection } from '@/components/selection/SelectionContext';

export default function ProductDetailDialog({ product, categoryName, onClose }) {
  const dialogRef = useRef(null);
  const remarksDialogRef = useRef(null);
  const { addOrUpdateItem, getItemQuantity, getItemRemarks, setItemRemarks } = useSelection();

  const existingSelectionQty = product ? getItemQuantity(product.id) : 0;
  const existingSelectionRemarks = product ? getItemRemarks(product.id) : '';

  const [selectedQty, setSelectedQty] = useState(1);
  const [remarksText, setRemarksText] = useState('');
  const [remarksPopupOpen, setRemarksPopupOpen] = useState(false);
  const [remarksDraft, setRemarksDraft] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (product) {
      setJustSaved(false);
      setSelectedQty(existingSelectionQty > 0 ? existingSelectionQty : 1);
      setRemarksText(existingSelectionRemarks);
      setRemarksPopupOpen(false);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [product, existingSelectionQty, existingSelectionRemarks]);

  useEffect(() => {
    const rDialog = remarksDialogRef.current;
    if (!rDialog) return;

    if (remarksPopupOpen) {
      setRemarksDraft(remarksText);
      if (!rDialog.open) rDialog.showModal();
    } else if (rDialog.open) {
      rDialog.close();
    }
  }, [remarksPopupOpen, remarksText]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);

    if ('closedBy' in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener('close', handleClose);
    }

    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, [onClose]);

  useEffect(() => {
    const rDialog = remarksDialogRef.current;
    if (!rDialog) return;
    const handleClose = () => setRemarksPopupOpen(false);
    rDialog.addEventListener('close', handleClose);
    return () => rDialog.removeEventListener('close', handleClose);
  }, []);

  if (!product) {
    return <dialog ref={dialogRef} closedby="any" aria-label="Product Sheet" />;
  }

  const canSelect = isProductAvailable(product);

  const handleConfirmSelection = () => {
    if (!canSelect) return;
    addOrUpdateItem(
      product,
      selectedQty,
      existingSelectionQty > 0 ? 'set' : 'add',
      remarksText
    );
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 1800);
  };

  const handleSaveRemarks = (e) => {
    e.preventDefault();
    const cleaned = remarksDraft.trim();
    setRemarksText(cleaned);
    if (existingSelectionQty > 0) {
      setItemRemarks(product.id, cleaned);
    }
    setRemarksPopupOpen(false);
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby="product-detail-title"
        className="w-[min(94vw,920px)] max-h-[90dvh] bg-[#F5EFE6] text-[#210817] border border-[#C9A227] shadow-2xl overflow-hidden"
      >
        <header className="flex items-center justify-between gap-4 bg-[#210817] text-[#F5EFE6] px-5 py-3.5 border-b border-[#C9A227]/45 shrink-0">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#C9A227]">
                {categoryName || 'DESIGN'}
              </p>
              <h1
                id="product-detail-title"
                className="font-serif-display text-2xl sm:text-3xl font-normal tracking-wide text-[#F5EFE6]"
              >
                {product.designCode}
              </h1>
            </div>
            <span className="text-xs px-2.5 py-0.5 border border-[#C9A227]/50 text-[#F5EFE6]/90">
              {canSelect
                ? 'Available'
                : AVAILABILITY_LABELS[product.availabilityStatus] || product.availabilityStatus}
            </span>
          </div>

          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close product view"
            className="inline-flex h-10 w-10 items-center justify-center border border-[#C9A227]/45 bg-[#12050D] text-[#F5EFE6] hover:border-[#C9A227] hover:text-[#C9A227] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Full Uncropped Product Sheet Image */}
        <div className="flex-1 min-h-0 overflow-y-auto ivory-scroll bg-white p-4 sm:p-6 flex items-center justify-center">
          <div className="w-full h-full min-h-[260px] sm:min-h-[400px] flex items-center justify-center">
            <ProductImage
              src={product.cadImageUrl}
              alt={`${product.designCode} product sheet`}
              designCode={product.designCode}
              label="Image Pending"
              className="bg-white"
              priority
            />
          </div>
        </div>

        <footer className="bg-[#FAF6F0] border-t border-[#DFD5C5] px-5 py-3.5 space-y-2.5 shrink-0">
          {canSelect ? (
            <>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-center justify-between sm:justify-start gap-3">
                  <span className="text-xs font-semibold tracking-[0.16em] uppercase text-[#210817]/75">
                    Quantity
                  </span>
                  <div className="inline-flex items-center border border-[#210817]/30 bg-[#F5EFE6]">
                    <button
                      type="button"
                      onClick={() => setSelectedQty((q) => Math.max(1, q - 1))}
                      disabled={selectedQty <= 1}
                      aria-label="Decrease quantity"
                      className="h-11 w-11 flex items-center justify-center text-[#210817] hover:bg-[#DFD5C5]/60 disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={selectedQty}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!Number.isFinite(val)) return;
                        setSelectedQty(Math.max(1, Math.min(999, val)));
                      }}
                      aria-label="Selected quantity"
                      className="h-11 w-14 bg-transparent text-center text-base font-bold text-[#210817] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedQty((q) => Math.min(999, q + 1))}
                      aria-label="Increase quantity"
                      className="h-11 w-11 flex items-center justify-center text-[#210817] hover:bg-[#DFD5C5]/60 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmSelection}
                  className="min-h-[46px] px-7 py-2.5 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#471E37] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {justSaved ? (
                    <>
                      <Check className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
                      Saved to Selection
                    </>
                  ) : existingSelectionQty > 0 ? (
                    `Update Selection (${selectedQty})`
                  ) : (
                    'Add to Selection'
                  )}
                </button>
              </div>

              {/* Add Remarks Row */}
              <div className="pt-2 border-t border-[#DFD5C5] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setRemarksPopupOpen(true)}
                  className="min-h-[38px] px-3.5 py-1.5 border border-[#210817]/30 bg-[#F5EFE6] text-xs font-semibold tracking-[0.12em] uppercase text-[#210817] hover:border-[#C9A227] inline-flex items-center gap-2 cursor-pointer"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden="true" />
                  {remarksText ? 'Edit Remarks' : 'Add Remarks'}
                </button>

                {remarksText ? (
                  <p className="text-xs text-[#210817]/80 truncate max-w-[480px]">
                    <span className="font-semibold text-[#210817]">Remarks:</span> {remarksText}
                  </p>
                ) : (
                  <span className="text-[11px] text-[#210817]/55">
                    Optional custom finish, purity, or size instructions
                  </span>
                )}
              </div>
            </>
          ) : (
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm font-medium text-[#210817]/75">
                This design is currently{' '}
                <strong>
                  {AVAILABILITY_LABELS[product.availabilityStatus] || product.availabilityStatus}
                </strong>
                .
              </p>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="min-h-[44px] px-6 py-2 border border-[#210817]/30 text-xs font-semibold tracking-[0.16em] uppercase text-[#210817] hover:bg-[#DFD5C5]/60 cursor-pointer"
              >
                Return to Grid
              </button>
            </div>
          )}
        </footer>
      </dialog>

      {/* Remarks Popup Dialog */}
      <dialog
        ref={remarksDialogRef}
        closedby="any"
        aria-labelledby="remarks-popup-title"
        className="w-[min(92vw,440px)] bg-[#F5EFE6] text-[#210817] border border-[#C9A227] shadow-2xl overflow-hidden"
      >
        {remarksPopupOpen ? (
          <form onSubmit={handleSaveRemarks} className="flex flex-col">
            <header className="flex items-center justify-between bg-[#210817] text-[#F5EFE6] px-4 py-3 border-b border-[#C9A227]/45">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-[#C9A227]">
                  DESIGN REMARKS
                </p>
                <h2 id="remarks-popup-title" className="font-serif-display text-xl text-[#F5EFE6]">
                  {product.designCode}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRemarksPopupOpen(false)}
                aria-label="Close remarks popup"
                className="h-9 w-9 inline-flex items-center justify-center border border-[#C9A227]/45 bg-[#12050D] text-[#F5EFE6] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>

            <div className="p-4 space-y-2">
              <label
                htmlFor="product-remarks-input"
                className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75"
              >
                Enter Remarks
              </label>
              <textarea
                id="product-remarks-input"
                rows={4}
                autoFocus
                value={remarksDraft}
                onChange={(e) => setRemarksDraft(e.target.value)}
                placeholder="e.g. 18K yellow gold, 16-inch chain, special stone color..."
                className="w-full bg-[#FAF6F0] border border-[#210817]/30 p-3 text-sm text-[#210817] placeholder:text-[#210817]/40 focus:border-[#C9A227] focus:outline-none"
              />
            </div>

            <footer className="bg-[#FAF6F0] border-t border-[#DFD5C5] px-4 py-3 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRemarksPopupOpen(false)}
                className="min-h-[40px] px-4 border border-[#210817]/30 text-xs font-semibold tracking-[0.14em] uppercase text-[#210817] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-5 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#471E37] cursor-pointer"
              >
                Save Remarks
              </button>
            </footer>
          </form>
        ) : null}
      </dialog>
    </>
  );
}
