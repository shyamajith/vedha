'use client';

import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { isProductAvailable } from '@/types/inventory';

const STORAGE_KEY = 'vedha_selection_basket_v1';

const SelectionContext = createContext(null);

export function SelectionProvider({ children }) {
  const [items, setItems] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  // Restore persisted selection from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(
            parsed.filter(
              (entry) =>
                entry &&
                entry.product &&
                entry.product.id &&
                Number.isFinite(Number(entry.quantity)) &&
                Number(entry.quantity) > 0
            )
          );
        }
      }
    } catch {
      // Ignore corrupt storage
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist changes to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  /**
   * Reconcile basket entries against freshly fetched live inventory records
   * so stock changes, availability updates, or spec edits are reflected accurately.
   */
  const syncWithInventory = useCallback((liveProducts) => {
    if (!Array.isArray(liveProducts)) return;
    const liveMap = new Map(liveProducts.map((p) => [p.id, p]));
    setItems((prev) =>
      prev.map((entry) => {
        const live = liveMap.get(entry.product.id);
        if (!live) {
          return {
            ...entry,
            missingFromCatalogue: true,
          };
        }
        return {
          ...entry,
          product: live,
          missingFromCatalogue: false,
        };
      })
    );
  }, []);

  const addOrUpdateItem = useCallback(
    (product, quantityDeltaOrExact = 1, mode = 'add', remarks = undefined) => {
      if (!product || !product.id) return;
      const qtyInput = Math.max(1, Math.min(999, parseInt(quantityDeltaOrExact, 10) || 1));

      setItems((prev) => {
        const existingIdx = prev.findIndex((i) => i.product.id === product.id);
        if (existingIdx === -1) {
          return [
            ...prev,
            {
              product,
              quantity: qtyInput,
              remarks: typeof remarks === 'string' ? remarks.trim() : '',
              missingFromCatalogue: false,
            },
          ];
        }

        return prev.map((entry, idx) => {
          if (idx !== existingIdx) return entry;
          const targetQty = mode === 'set' ? qtyInput : entry.quantity + qtyInput;
          return {
            ...entry,
            product,
            quantity: Math.max(1, Math.min(999, targetQty)),
            remarks: remarks !== undefined ? String(remarks || '').trim() : entry.remarks || '',
            missingFromCatalogue: false,
          };
        });
      });
    },
    []
  );

  const setItemRemarks = useCallback((productId, remarks) => {
    const clean = String(remarks || '').trim();
    setItems((prev) =>
      prev.map((entry) =>
        entry.product.id === productId ? { ...entry, remarks: clean } : entry
      )
    );
  }, []);

  const setItemQuantity = useCallback((productId, nextQty) => {
    const qty = parseInt(nextQty, 10);
    if (!Number.isFinite(qty) || qty <= 0) {
      setItems((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }

    setItems((prev) =>
      prev.map((entry) => {
        if (entry.product.id !== productId) return entry;
        return { ...entry, quantity: Math.max(1, Math.min(999, qty)) };
      })
    );
  }, []);

  const removeItem = useCallback((productId) => {
    setItems((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const clearSelection = useCallback(() => {
    setItems([]);
  }, []);

  const getItemQuantity = useCallback(
    (productId) => {
      const found = items.find((i) => i.product.id === productId);
      return found ? found.quantity : 0;
    },
    [items]
  );

  const getItemRemarks = useCallback(
    (productId) => {
      const found = items.find((i) => i.product.id === productId);
      return found?.remarks || '';
    },
    [items]
  );

  // Detect unavailable designs before export
  const stockIssues = useMemo(() => {
    const issues = [];
    for (const entry of items) {
      if (entry.missingFromCatalogue) {
        issues.push({
          productId: entry.product.id,
          designCode: entry.product.designCode,
          reason: 'This design is no longer active in the catalogue.',
        });
      } else if (!isProductAvailable(entry.product)) {
        issues.push({
          productId: entry.product.id,
          designCode: entry.product.designCode,
          reason: 'Currently marked out of stock or unavailable.',
        });
      }
    }
    return issues;
  }, [items]);

  const totalDesigns = items.length;
  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      hydrated,
      totalDesigns,
      totalUnits,
      stockIssues,
      addOrUpdateItem,
      setItemQuantity,
      setItemRemarks,
      removeItem,
      clearSelection,
      getItemQuantity,
      getItemRemarks,
      syncWithInventory,
    }),
    [
      items,
      hydrated,
      totalDesigns,
      totalUnits,
      stockIssues,
      addOrUpdateItem,
      setItemQuantity,
      setItemRemarks,
      removeItem,
      clearSelection,
      getItemQuantity,
      getItemRemarks,
      syncWithInventory,
    ]
  );

  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>;
}

export function useSelection() {
  const ctx = useContext(SelectionContext);
  if (!ctx) {
    throw new Error('useSelection must be used within a SelectionProvider.');
  }
  return ctx;
}
