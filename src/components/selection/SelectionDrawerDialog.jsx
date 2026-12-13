'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Minus,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import ProductImage from '@/components/shared/ProductImage';
import { useSelection } from '@/components/selection/SelectionContext';
import {
  AVAILABILITY_LABELS,
  isProductAvailable,
} from '@/types/inventory';
import {
  checkIsCurrentUserAdmin,
  createClientRecord,
  fetchClientsAndOrders,
  recordClientOrder,
} from '@/lib/inventory/service';

export default function SelectionDrawerDialog({
  open,
  categories,
  onClose,
  onInspectProduct,
}) {
  const dialogRef = useRef(null);
  const {
    items,
    totalDesigns,
    totalUnits,
    stockIssues,
    setItemQuantity,
    removeItem,
    clearSelection,
  } = useSelection();

  const [buyerReference, setBuyerReference] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState(null);

  // Authorized representative / admin client recording
  const [isAdminSession, setIsAdminSession] = useState(false);
  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [showQuickClient, setShowQuickClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientCity, setNewClientCity] = useState('');
  const [creatingClient, setCreatingClient] = useState(false);

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setExportStatus(null);
      if (!dialog.open) dialog.showModal();

      // Check if signed in as staff/admin so we can offer client selection & order logging
      checkIsCurrentUserAdmin()
        .then(async (isAdmin) => {
          setIsAdminSession(isAdmin);
          if (isAdmin) {
            const { clients: list } = await fetchClientsAndOrders();
            setClients(list);
          }
        })
        .catch(() => setIsAdminSession(false));
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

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

  const handleQuickAddClient = async () => {
    if (!newClientName.trim()) return;
    setCreatingClient(true);
    try {
      const created = await createClientRecord({
        clientName: newClientName,
        city: newClientCity,
      });
      setClients((prev) =>
        [...prev, created].sort((a, b) => a.clientName.localeCompare(b.clientName))
      );
      setSelectedClientId(created.id);
      setNewClientName('');
      setNewClientCity('');
      setShowQuickClient(false);
    } catch (err) {
      setExportStatus({
        type: 'error',
        message: err?.message || 'Could not add client.',
      });
    } finally {
      setCreatingClient(false);
    }
  };

  const handleExport = async () => {
    if (items.length === 0) return;
    setIsExporting(true);
    setExportStatus(null);
    try {
      const selectedClient = clients.find((c) => c.id === selectedClientId);
      const effectiveReference =
        buyerReference.trim() || selectedClient?.clientName || '';

      if (isAdminSession && selectedClientId) {
        await recordClientOrder({
          clientId: selectedClientId,
          referenceNote: buyerReference.trim() || null,
          selectionItems: items,
          categories,
        });
      }

      const { exportSelectionToExcel } = await import('@/lib/excel/exportSelection');
      const result = await exportSelectionToExcel(items, categories, {
        buyerReference: effectiveReference,
      });

      // Reset selection after completed export so the next client starts fresh at 0
      clearSelection();
      setBuyerReference('');
      setSelectedClientId('');

      setExportStatus({
        type: 'success',
        message:
          isAdminSession && selectedClient
            ? `Saved to ${selectedClient.clientName}'s order history and downloaded ${result.fileName}. Selection cleared for the next client.`
            : `Downloaded ${result.fileName} (${result.rowCount} designs, ${result.totalUnits} units). Selection cleared for the next client.`,
      });
    } catch (err) {
      setExportStatus({
        type: 'error',
        message: err?.message || 'Failed to generate Excel workbook.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="selection-drawer-title"
      className="w-[min(94vw,680px)] max-h-[86dvh] bg-[#F5EFE6] text-[#210817] border border-[#C9A227] shadow-2xl overflow-hidden"
    >
      {open ? (
        <>
      <header className="flex items-center justify-between gap-3 bg-[#210817] text-[#F5EFE6] px-5 py-3 border-b border-[#C9A227]/45 shrink-0">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#C9A227]">
            WHOLESALE SELECTION SHEET
          </p>
          <h1
            id="selection-drawer-title"
            className="font-serif-display text-xl sm:text-2xl font-normal tracking-wide text-[#F5EFE6]"
          >
            Selected Designs ({totalDesigns})
          </h1>
        </div>

        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close selection basket"
          className="inline-flex h-10 w-10 items-center justify-center border border-[#C9A227]/45 bg-[#12050D] text-[#F5EFE6] hover:border-[#C9A227] hover:text-[#C9A227] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto ivory-scroll p-4 sm:p-5 space-y-3">
        {stockIssues.length > 0 && (
          <div
            role="alert"
            className="bg-[#210817] text-[#F5EFE6] border border-[#C9A227] px-3.5 py-2.5 flex items-start gap-2.5 text-xs"
          >
            <AlertTriangle className="h-4 w-4 text-[#C9A227] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#C9A227] uppercase tracking-[0.12em] text-[10px] mb-0.5">
                Stock Availability Notice
              </p>
              <ul className="m-0 pl-4 space-y-0.5 text-[#F5EFE6]/90">
                {stockIssues.map((issue) => (
                  <li key={issue.productId}>
                    <strong>{issue.designCode}:</strong> {issue.reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {items.length === 0 ? (
          <div className="bg-[#FAF6F0] border border-[#DFD5C5] px-5 py-10 text-center">
            <p className="font-serif-display text-xl text-[#210817]">
              No Designs Selected Yet
            </p>
            <p className="mt-1.5 text-xs text-[#210817]/70 max-w-sm mx-auto">
              Browse categories, inspect CAD sheets, and tap{' '}
              <strong>Add to Selection</strong> to build your wholesale reference sheet.
            </p>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="mt-4 min-h-[42px] px-5 py-2 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#471E37] cursor-pointer"
            >
              Browse Catalogue
            </button>
          </div>
        ) : (
          <ul className="space-y-2.5 list-none p-0 m-0">
            {items.map((entry) => {
              const { product, quantity, remarks, missingFromCatalogue } = entry;
              const isAvailable = isProductAvailable(product);
              const catName = categoryMap.get(product.categoryId) || '';
              const hasIssue = missingFromCatalogue || !isAvailable;

              return (
                <li
                  key={product.id}
                  className={`bg-[#FAF6F0] border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    hasIssue ? 'border-[#C9A227]' : 'border-[#DFD5C5]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        dialogRef.current?.close();
                        onInspectProduct(product);
                      }}
                      className="h-14 w-16 shrink-0 border border-[#DFD5C5] bg-white overflow-hidden cursor-pointer"
                      aria-label={`Inspect ${product.designCode}`}
                    >
                      <ProductImage
                        src={product.cadImageUrl}
                        alt={product.designCode}
                        designCode={product.designCode}
                        className="bg-white"
                      />
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            dialogRef.current?.close();
                            onInspectProduct(product);
                          }}
                          className="text-sm font-bold tracking-[0.06em] text-[#210817] hover:underline cursor-pointer text-left"
                        >
                          {product.designCode}
                        </button>
                        {catName && (
                          <span className="text-[10px] font-semibold tracking-[0.12em] uppercase text-[#C9A227]">
                            {catName}
                          </span>
                        )}
                      </div>

                      {hasIssue && (
                        <p className="mt-0.5 text-[11px] font-medium text-[#210817]/65">
                          {missingFromCatalogue
                            ? 'Unavailable in catalogue'
                            : AVAILABILITY_LABELS[product.availabilityStatus] || 'Unavailable'}
                        </p>
                      )}

                      {remarks && (
                        <p className="mt-0.5 text-[11px] text-[#210817]/80 truncate">
                          <span className="font-semibold">Remarks:</span> {remarks}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 shrink-0">
                    <div className="inline-flex items-center border border-[#210817]/30 bg-[#F5EFE6]">
                      <button
                        type="button"
                        onClick={() => setItemQuantity(product.id, quantity - 1)}
                        disabled={quantity <= 1}
                        aria-label={`Decrease quantity for ${product.designCode}`}
                        className="h-10 w-10 flex items-center justify-center text-[#210817] hover:bg-[#DFD5C5]/70 disabled:opacity-35 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={quantity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          if (Number.isFinite(val)) setItemQuantity(product.id, val);
                        }}
                        aria-label={`Quantity for ${product.designCode}`}
                        className="h-10 w-12 bg-transparent text-center text-sm font-bold text-[#210817] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setItemQuantity(product.id, quantity + 1)}
                        aria-label={`Increase quantity for ${product.designCode}`}
                        className="h-10 w-10 flex items-center justify-center text-[#210817] hover:bg-[#DFD5C5]/70 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(product.id)}
                      aria-label={`Remove ${product.designCode} from selection`}
                      className="h-10 w-10 flex items-center justify-center border border-[#210817]/20 text-[#210817]/70 hover:text-[#210817] hover:border-[#210817] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {exportStatus && (
          <div
            role="status"
            className={`p-3 border flex items-start gap-2.5 text-xs ${
              exportStatus.type === 'success'
                ? 'bg-[#210817] text-[#F5EFE6] border-[#C9A227]'
                : 'bg-[#FAF6F0] text-[#210817] border-[#210817]'
            }`}
          >
            <CheckCircle2
              className={`h-4 w-4 shrink-0 mt-0.5 ${
                exportStatus.type === 'success' ? 'text-[#C9A227]' : 'text-[#210817]'
              }`}
              aria-hidden="true"
            />
            <span>{exportStatus.message}</span>
          </div>
        )}
      </div>

      {items.length > 0 && (
        <footer className="bg-[#FAF6F0] border-t border-[#DFD5C5] px-5 py-3 space-y-2.5 shrink-0">
          {/* Staff Client Assignment (only visible when signed in as Admin) */}
          {isAdminSession && (
            <div className="bg-[#F5EFE6] border border-[#DFD5C5] p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="basket-client-select"
                  className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#210817]"
                >
                  Save to Client History (Optional)
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickClient((v) => !v)}
                  className="text-[11px] font-semibold text-[#210817] hover:text-[#C9A227] inline-flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="h-3 w-3" aria-hidden="true" />
                  {showQuickClient ? 'Cancel' : '+ New Client'}
                </button>
              </div>

              {showQuickClient ? (
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Client / Firm Name *"
                    className="h-9 flex-1 min-w-[140px] bg-[#FAF6F0] border border-[#210817]/25 px-2.5 text-xs"
                  />
                  <input
                    type="text"
                    value={newClientCity}
                    onChange={(e) => setNewClientCity(e.target.value)}
                    placeholder="City"
                    className="h-9 w-28 bg-[#FAF6F0] border border-[#210817]/25 px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleQuickAddClient}
                    disabled={creatingClient || !newClientName.trim()}
                    className="h-9 px-3 bg-[#210817] text-[#F5EFE6] text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer disabled:opacity-50"
                  >
                    {creatingClient ? '...' : 'Add'}
                  </button>
                </div>
              ) : (
                <select
                  id="basket-client-select"
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="h-9 w-full bg-[#FAF6F0] border border-[#210817]/25 px-2.5 text-xs text-[#210817]"
                >
                  <option value="">Export Excel only (do not log to a client)</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.clientName}
                      {c.city ? ` (${c.city})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <input
              id="buyer-ref-input"
              type="text"
              value={buyerReference}
              onChange={(e) => setBuyerReference(e.target.value)}
              placeholder="Meeting / Store Reference (optional)"
              aria-label="Meeting reference note"
              className="h-10 flex-1 bg-[#F5EFE6] border border-[#210817]/25 px-3 text-xs text-[#210817] placeholder:text-[#210817]/45 focus:border-[#C9A227] focus:outline-none"
            />

            <div className="flex items-center gap-3 text-xs text-[#210817]/80 shrink-0">
              <span>
                Designs: <strong>{totalDesigns}</strong>
              </span>
              <span>
                Units: <strong>{totalUnits}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="min-h-[42px] px-4 py-2 border border-[#210817]/30 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817] hover:bg-[#DFD5C5]/60 cursor-pointer"
              >
                Continue Browsing
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="min-h-[42px] px-3 py-2 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#210817]/65 hover:text-[#210817] cursor-pointer"
              >
                Clear
              </button>
            </div>

            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="min-h-[44px] px-6 py-2.5 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#471E37] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
              {isExporting
                ? 'Exporting...'
                : isAdminSession && selectedClientId
                  ? 'Save & Export as Excel Sheet'
                  : 'Export as Excel Sheet'}
            </button>
          </div>
        </footer>
      )}
        </>
      ) : null}
    </dialog>
  );
}
