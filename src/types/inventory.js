/**
 * VEDHA JEWELZ B2B Wholesale Digital Catalogue
 * Simplified Data Model & Helpers
 */

export const AVAILABILITY_STATUS = {
  AVAILABLE: 'available',
  OUT_OF_STOCK: 'out_of_stock',
  ARCHIVED: 'archived',
};

export const AVAILABILITY_LABELS = {
  available: 'Available',
  out_of_stock: 'Out of Stock',
  archived: 'Archived',
};

export const DEFAULT_CATEGORIES = [
  { id: 'local-cat-nosepin', slug: 'nosepin', name: 'Nosepin', imageUrl: null, displayOrder: 1, isActive: true },
  { id: 'local-cat-ring', slug: 'ring', name: 'Ring', imageUrl: null, displayOrder: 2, isActive: true },
  { id: 'local-cat-earring', slug: 'earring', name: 'Earring', imageUrl: null, displayOrder: 3, isActive: true },
  { id: 'local-cat-pendant', slug: 'pendant', name: 'Pendant', imageUrl: null, displayOrder: 4, isActive: true },
  { id: 'local-cat-chain-pendant', slug: 'chain-pendant', name: 'Chain Pendant', imageUrl: null, displayOrder: 5, isActive: true },
  { id: 'local-cat-chain-bracelet', slug: 'chain-bracelet', name: 'Chain Bracelet', imageUrl: null, displayOrder: 6, isActive: true },
  { id: 'local-cat-bangle-bracelet', slug: 'bangle-bracelet', name: 'Bangle Bracelet', imageUrl: null, displayOrder: 7, isActive: true },
  { id: 'local-cat-necklace', slug: 'necklace', name: 'Necklace', imageUrl: null, displayOrder: 8, isActive: true },
];

export function mapCategoryFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    imageUrl: row.image_url || null,
    displayOrder: Number.isFinite(Number(row.display_order)) ? Number(row.display_order) : 0,
    isActive: row.is_active !== false,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

export function mapProductFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    designCode: row.design_code,
    categoryId: row.category_id,
    cadImageUrl: row.cad_image_url || null,
    availabilityStatus: row.availability_status || AVAILABILITY_STATUS.AVAILABLE,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

export function mapClientFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    clientName: row.client_name,
    contactPerson: row.contact_person || null,
    phone: row.phone || null,
    city: row.city || null,
    notes: row.notes || null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

export function mapClientOrderFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    clientId: row.client_id,
    orderDate: row.order_date || row.created_at || null,
    referenceNote: row.reference_note || null,
    totalDesigns: Number(row.total_designs || 0),
    totalUnits: Number(row.total_units || 0),
    itemsSnapshot: Array.isArray(row.items_snapshot) ? row.items_snapshot : [],
    createdAt: row.created_at || null,
  };
}

export function isProductAvailable(product) {
  return Boolean(product && product.availabilityStatus === AVAILABILITY_STATUS.AVAILABLE);
}
