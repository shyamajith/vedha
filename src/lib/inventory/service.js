import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  AVAILABILITY_STATUS,
  DEFAULT_CATEGORIES,
  mapCategoryFromDb,
  mapClientFromDb,
  mapClientOrderFromDb,
  mapProductFromDb,
} from '@/types/inventory';

const LOCAL_CATS_KEY = 'vedha_dev_categories_v1';
const LOCAL_PRODS_KEY = 'vedha_dev_products_v3';
const LOCAL_CLIENTS_KEY = 'vedha_dev_clients_v1';
const LOCAL_ORDERS_KEY = 'vedha_dev_client_orders_v1';
const LOCAL_DEV_ADMIN_KEY = 'vedha_dev_admin_session_v1';

export function slugifyCategory(name) {
  return (
    String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `category-${Date.now()}`
  );
}

/**
 * Derive a clean Design ID from an uploaded CAD image filename (e.g. "VJ-104.jpg" -> "VJ-104").
 */
export function deriveDesignCodeFromFilename(filename) {
  const base = String(filename || '')
    .replace(/\.[^/.]+$/, '')
    .trim()
    .replace(/\s+/g, '-');
  return base.toUpperCase();
}

function readLocalStore(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalStore(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore localStorage quota limits in temporary local dev mode
  }
}

function ensureLocalCategories() {
  const existing = readLocalStore(LOCAL_CATS_KEY, null);
  if (existing && existing.length > 0) return existing;
  writeLocalStore(LOCAL_CATS_KEY, DEFAULT_CATEGORIES);
  return DEFAULT_CATEGORIES;
}

export function isLocalDevAdminActive() {
  if (isSupabaseConfigured()) return false;
  if (typeof window === 'undefined') return false;
  return window.sessionStorage.getItem(LOCAL_DEV_ADMIN_KEY) === 'active';
}

export function setLocalDevAdminActive(active) {
  if (typeof window === 'undefined') return;
  if (active && !isSupabaseConfigured()) {
    window.sessionStorage.setItem(LOCAL_DEV_ADMIN_KEY, 'active');
  } else {
    window.sessionStorage.removeItem(LOCAL_DEV_ADMIN_KEY);
  }
}

export async function checkIsCurrentUserAdmin() {
  if (!isSupabaseConfigured()) {
    return isLocalDevAdminActive();
  }
  const supabase = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();
  return Boolean(data);
}

/**
 * Fetch public catalogue categories & non-archived products.
 */
export async function fetchPublicCatalogueData() {
  if (!isSupabaseConfigured()) {
    const categories = ensureLocalCategories()
      .filter((c) => c.isActive !== false)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name));
    const activeCatIds = new Set(categories.map((c) => c.id));
    const products = readLocalStore(LOCAL_PRODS_KEY, []).filter(
      (p) => p.availabilityStatus !== AVAILABILITY_STATUS.ARCHIVED && activeCatIds.has(p.categoryId)
    );

    return { categories, products, source: 'local-dev' };
  }

  const supabase = getSupabaseBrowserClient();
  const [catRes, prodRes] = await Promise.all([
    supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase.from('public_products').select('*').order('created_at', { ascending: false }),
  ]);

  if (catRes.error) throw new Error(catRes.error.message || 'Failed to load categories.');
  if (prodRes.error) throw new Error(prodRes.error.message || 'Failed to load products.');

  return {
    categories: (catRes.data || []).map(mapCategoryFromDb),
    products: (prodRes.data || []).map(mapProductFromDb),
    source: 'supabase',
  };
}

/**
 * Fetch full admin inventory (all categories, all products including archived).
 */
export async function fetchAdminInventoryData() {
  if (!isSupabaseConfigured()) {
    const categories = ensureLocalCategories()
      .slice()
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name));
    const products = readLocalStore(LOCAL_PRODS_KEY, []);
    return { categories, products, source: 'local-dev' };
  }

  const supabase = getSupabaseBrowserClient();
  const [catRes, prodRes] = await Promise.all([
    supabase
      .from('categories')
      .select('*')
      .order('display_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase.from('products').select('*').order('created_at', { ascending: false }),
  ]);

  if (catRes.error) throw new Error(catRes.error.message || 'Failed to load admin categories.');
  if (prodRes.error) throw new Error(prodRes.error.message || 'Failed to load admin products.');

  return {
    categories: (catRes.data || []).map(mapCategoryFromDb),
    products: (prodRes.data || []).map(mapProductFromDb),
    source: 'supabase',
  };
}

function buildProductDbPayload(input) {
  const toNullStr = (v) => {
    if (v === null || v === undefined) return null;
    const s = String(v).trim();
    return s.length > 0 ? s : null;
  };

  return {
    design_code: String(input.designCode || '').trim().toUpperCase(),
    category_id: input.categoryId,
    cad_image_url: toNullStr(input.cadImageUrl),
    availability_status: input.availabilityStatus || AVAILABILITY_STATUS.AVAILABLE,
  };
}

export function validateProductInput(input) {
  const errors = {};
  if (!input.designCode || !String(input.designCode).trim()) {
    errors.designCode = 'Design ID is required.';
  }
  if (!input.categoryId) {
    errors.categoryId = 'Category is required.';
  }
  return errors;
}

export async function createProduct(input) {
  const errors = validateProductInput(input);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }

  const payload = buildProductDbPayload(input);

  if (!isSupabaseConfigured()) {
    const products = readLocalStore(LOCAL_PRODS_KEY, []);
    if (products.some((p) => p.designCode.toUpperCase() === payload.design_code)) {
      throw new Error(`Design ID "${payload.design_code}" already exists.`);
    }
    const now = new Date().toISOString();
    const created = mapProductFromDb({
      ...payload,
      id: `local-prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: now,
      updated_at: now,
    });
    writeLocalStore(LOCAL_PRODS_KEY, [created, ...products]);
    return created;
  }

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase.from('products').insert(payload).select('*').single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Design ID "${payload.design_code}" already exists.`);
    }
    throw new Error(error.message || 'Failed to save product.');
  }

  return mapProductFromDb(data);
}

export async function updateProduct(productId, input) {
  const errors = validateProductInput(input);
  if (Object.keys(errors).length > 0) {
    throw new Error(Object.values(errors)[0]);
  }

  const payload = buildProductDbPayload(input);

  if (!isSupabaseConfigured()) {
    const products = readLocalStore(LOCAL_PRODS_KEY, []);
    if (products.some((p) => p.id !== productId && p.designCode.toUpperCase() === payload.design_code)) {
      throw new Error(`Design ID "${payload.design_code}" already exists.`);
    }
    const now = new Date().toISOString();
    let updatedItem = null;
    const next = products.map((p) => {
      if (p.id !== productId) return p;
      updatedItem = mapProductFromDb({
        ...payload,
        id: productId,
        created_at: p.createdAt || now,
        updated_at: now,
      });
      return updatedItem;
    });
    if (!updatedItem) throw new Error('Product not found.');
    writeLocalStore(LOCAL_PRODS_KEY, next);
    return updatedItem;
  }

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from('products')
    .update(payload)
    .eq('id', productId)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Design ID "${payload.design_code}" already exists.`);
    }
    throw new Error(error.message || 'Failed to update product.');
  }

  return mapProductFromDb(data);
}

export async function updateProductAvailability(productId, availabilityStatus) {
  const nextStatus = availabilityStatus || AVAILABILITY_STATUS.AVAILABLE;

  if (!isSupabaseConfigured()) {
    const products = readLocalStore(LOCAL_PRODS_KEY, []);
    let updatedItem = null;
    const next = products.map((p) => {
      if (p.id !== productId) return p;
      updatedItem = {
        ...p,
        availabilityStatus: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      return updatedItem;
    });
    if (!updatedItem) throw new Error('Product not found.');
    writeLocalStore(LOCAL_PRODS_KEY, next);
    return updatedItem;
  }

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from('products')
    .update({
      availability_status: nextStatus,
    })
    .eq('id', productId)
    .select('*')
    .single();

  if (error) throw new Error(error.message || 'Failed to update availability.');
  return mapProductFromDb(data);
}

export async function deleteProduct(productId) {
  if (!isSupabaseConfigured()) {
    const products = readLocalStore(LOCAL_PRODS_KEY, []);
    writeLocalStore(
      LOCAL_PRODS_KEY,
      products.filter((p) => p.id !== productId)
    );
    return;
  }

  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.from('products').delete().eq('id', productId);
  if (error) throw new Error(error.message || 'Failed to delete product.');
}

/**
 * Batch folder stock update:
 * - replaceMode === 'uploaded_categories' (default): archives prior active items ONLY in the
 *   categories being uploaded, then upserts incoming items.
 * - replaceMode === 'all_active': archives ALL prior active items not present in the incoming batch.
 * - replaceMode === 'merge': adds/updates incoming items without archiving existing active stock.
 */
export async function applyFolderStockUpdate(
  batchItems,
  { replaceMode = 'uploaded_categories', replaceExisting } = {}
) {
  if (!Array.isArray(batchItems) || batchItems.length === 0) {
    throw new Error('No valid products in batch to publish.');
  }

  const resolvedMode =
    replaceExisting === false ? 'merge' : replaceMode || 'uploaded_categories';

  const payloads = batchItems.map((item) => {
    const errs = validateProductInput(item);
    if (Object.keys(errs).length > 0) {
      throw new Error(`${item.designCode || 'Item'}: ${Object.values(errs)[0]}`);
    }
    return buildProductDbPayload(item);
  });

  const dedupedMap = new Map();
  for (const p of payloads) {
    dedupedMap.set(p.design_code, p);
  }
  const uniquePayloads = Array.from(dedupedMap.values());
  const incomingCodes = new Set(uniquePayloads.map((p) => p.design_code));
  const incomingCategoryIds = new Set(uniquePayloads.map((p) => p.category_id));

  if (!isSupabaseConfigured()) {
    const existing = readLocalStore(LOCAL_PRODS_KEY, []);
    const now = new Date().toISOString();
    const existingByCode = new Map(existing.map((p) => [p.designCode.toUpperCase(), p]));

    const nextList = [];
    for (const oldProd of existing) {
      const code = oldProd.designCode.toUpperCase();
      if (incomingCodes.has(code)) continue;

      const shouldArchive =
        oldProd.availabilityStatus !== AVAILABILITY_STATUS.ARCHIVED &&
        (resolvedMode === 'all_active' ||
          (resolvedMode === 'uploaded_categories' && incomingCategoryIds.has(oldProd.categoryId)));

      if (shouldArchive) {
        nextList.push({
          ...oldProd,
          availabilityStatus: AVAILABILITY_STATUS.ARCHIVED,
          updatedAt: now,
        });
      } else {
        nextList.push(oldProd);
      }
    }

    for (const payload of uniquePayloads) {
      const prev = existingByCode.get(payload.design_code);
      nextList.unshift(
        mapProductFromDb({
          ...payload,
          id: prev?.id || `local-prod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          created_at: prev?.createdAt || now,
          updated_at: now,
        })
      );
    }

    writeLocalStore(LOCAL_PRODS_KEY, nextList);
    return { publishedCount: uniquePayloads.length };
  }

  const supabase = getSupabaseBrowserClient();

  if (resolvedMode !== 'merge') {
    let query = supabase
      .from('products')
      .select('id, design_code, category_id, availability_status')
      .neq('availability_status', AVAILABILITY_STATUS.ARCHIVED);

    if (resolvedMode === 'uploaded_categories') {
      query = query.in('category_id', Array.from(incomingCategoryIds));
    }

    const { data: currentRows, error: fetchErr } = await query;
    if (fetchErr) throw new Error(fetchErr.message || 'Failed to read existing stock.');

    const idsToArchive = (currentRows || [])
      .filter((row) => !incomingCodes.has(String(row.design_code).toUpperCase()))
      .map((row) => row.id);

    if (idsToArchive.length > 0) {
      const { error: archErr } = await supabase
        .from('products')
        .update({ availability_status: AVAILABILITY_STATUS.ARCHIVED })
        .in('id', idsToArchive);
      if (archErr) throw new Error(archErr.message || 'Failed to archive previous active stock.');
    }
  }

  const { error: upsertErr } = await supabase
    .from('products')
    .upsert(uniquePayloads, { onConflict: 'design_code' });

  if (upsertErr) {
    throw new Error(upsertErr.message || 'Failed to publish folder stock.');
  }

  return { publishedCount: uniquePayloads.length };
}

/* ==========================================================================
   CATEGORIES
   ========================================================================== */

export async function createCategory({ name, imageUrl = null, displayOrder = 0, isActive = true }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Category name is required.');
  const slug = slugifyCategory(cleanName);

  if (!isSupabaseConfigured()) {
    const categories = ensureLocalCategories();
    if (categories.some((c) => c.slug === slug)) {
      throw new Error(`Category "${cleanName}" already exists.`);
    }
    const created = {
      id: `local-cat-${Date.now()}`,
      slug,
      name: cleanName,
      imageUrl: imageUrl || null,
      displayOrder: Number(displayOrder) || categories.length + 1,
      isActive: Boolean(isActive),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    writeLocalStore(LOCAL_CATS_KEY, [...categories, created]);
    return created;
  }

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from('categories')
    .insert({
      slug,
      name: cleanName,
      image_url: imageUrl || null,
      display_order: Number(displayOrder) || 0,
      is_active: Boolean(isActive),
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Category "${cleanName}" already exists.`);
    }
    throw new Error(error.message || 'Failed to create category.');
  }
  return mapCategoryFromDb(data);
}

export async function updateCategory(categoryId, { name, imageUrl, displayOrder, isActive }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Category name is required.');

  if (!isSupabaseConfigured()) {
    const categories = ensureLocalCategories();
    let updated = null;
    const next = categories.map((c) => {
      if (c.id !== categoryId) return c;
      updated = {
        ...c,
        name: cleanName,
        imageUrl: imageUrl !== undefined ? imageUrl : c.imageUrl,
        displayOrder: displayOrder !== undefined ? Number(displayOrder) : c.displayOrder,
        isActive: isActive !== undefined ? Boolean(isActive) : c.isActive,
        updatedAt: new Date().toISOString(),
      };
      return updated;
    });
    if (!updated) throw new Error('Category not found.');
    writeLocalStore(LOCAL_CATS_KEY, next);
    return updated;
  }

  const supabase = getSupabaseBrowserClient();
  const updatePayload = { name: cleanName };
  if (imageUrl !== undefined) updatePayload.image_url = imageUrl;
  if (displayOrder !== undefined) updatePayload.display_order = Number(displayOrder);
  if (isActive !== undefined) updatePayload.is_active = Boolean(isActive);

  const { data, error } = await supabase
    .from('categories')
    .update(updatePayload)
    .eq('id', categoryId)
    .select('*')
    .single();

  if (error) throw new Error(error.message || 'Failed to update category.');
  return mapCategoryFromDb(data);
}

export async function reassignCategoryAndDelete(sourceCategoryId, targetCategoryId = null) {
  if (!isSupabaseConfigured()) {
    const products = readLocalStore(LOCAL_PRODS_KEY, []);
    const assignedCount = products.filter((p) => p.categoryId === sourceCategoryId).length;
    if (assignedCount > 0) {
      if (!targetCategoryId || targetCategoryId === sourceCategoryId) {
        throw new Error('Reassign products to another category before deleting.');
      }
      const reassigned = products.map((p) =>
        p.categoryId === sourceCategoryId ? { ...p, categoryId: targetCategoryId } : p
      );
      writeLocalStore(LOCAL_PRODS_KEY, reassigned);
    }
    const categories = ensureLocalCategories();
    writeLocalStore(
      LOCAL_CATS_KEY,
      categories.filter((c) => c.id !== sourceCategoryId)
    );
    return;
  }

  const supabase = getSupabaseBrowserClient();
  const { count, error: countErr } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', sourceCategoryId);

  if (countErr) throw new Error(countErr.message || 'Failed to check category products.');

  if ((count || 0) > 0) {
    if (!targetCategoryId || targetCategoryId === sourceCategoryId) {
      throw new Error('Choose a target category to reassign existing products before deleting.');
    }
    const { error: moveErr } = await supabase
      .from('products')
      .update({ category_id: targetCategoryId })
      .eq('category_id', sourceCategoryId);
    if (moveErr) throw new Error(moveErr.message || 'Failed to reassign products.');
  }

  const { error: delErr } = await supabase.from('categories').delete().eq('id', sourceCategoryId);
  if (delErr) throw new Error(delErr.message || 'Failed to delete category.');
}

/* ==========================================================================
   CLIENTS & ORDER HISTORY
   ========================================================================== */

export async function fetchClientsAndOrders() {
  if (!isSupabaseConfigured()) {
    const clients = readLocalStore(LOCAL_CLIENTS_KEY, []).sort((a, b) =>
      a.clientName.localeCompare(b.clientName)
    );
    const orders = readLocalStore(LOCAL_ORDERS_KEY, []).sort(
      (a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime()
    );
    return { clients, orders };
  }

  const supabase = getSupabaseBrowserClient();
  const [clientRes, orderRes] = await Promise.all([
    supabase.from('clients').select('*').order('client_name', { ascending: true }),
    supabase.from('client_orders').select('*').order('order_date', { ascending: false }),
  ]);

  if (clientRes.error) throw new Error(clientRes.error.message || 'Failed to load clients.');
  if (orderRes.error) throw new Error(orderRes.error.message || 'Failed to load client orders.');

  return {
    clients: (clientRes.data || []).map(mapClientFromDb),
    orders: (orderRes.data || []).map(mapClientOrderFromDb),
  };
}

export async function createClientRecord({ clientName, contactPerson, phone, city, notes }) {
  const cleanName = String(clientName || '').trim();
  if (!cleanName) throw new Error('Client / Firm name is required.');

  const payload = {
    client_name: cleanName,
    contact_person: contactPerson?.trim() || null,
    phone: phone?.trim() || null,
    city: city?.trim() || null,
    notes: notes?.trim() || null,
  };

  if (!isSupabaseConfigured()) {
    const clients = readLocalStore(LOCAL_CLIENTS_KEY, []);
    const now = new Date().toISOString();
    const created = mapClientFromDb({
      ...payload,
      id: `local-client-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: now,
      updated_at: now,
    });
    writeLocalStore(LOCAL_CLIENTS_KEY, [...clients, created]);
    return created;
  }

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase.from('clients').insert(payload).select('*').single();
  if (error) throw new Error(error.message || 'Failed to add client.');
  return mapClientFromDb(data);
}

export async function deleteClientRecord(clientId) {
  if (!isSupabaseConfigured()) {
    const clients = readLocalStore(LOCAL_CLIENTS_KEY, []);
    const orders = readLocalStore(LOCAL_ORDERS_KEY, []);
    writeLocalStore(
      LOCAL_CLIENTS_KEY,
      clients.filter((c) => c.id !== clientId)
    );
    writeLocalStore(
      LOCAL_ORDERS_KEY,
      orders.filter((o) => o.clientId !== clientId)
    );
    return;
  }

  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.from('clients').delete().eq('id', clientId);
  if (error) throw new Error(error.message || 'Failed to delete client.');
}

export async function recordClientOrder({ clientId, referenceNote, selectionItems, categories = [] }) {
  if (!clientId) throw new Error('Client is required to record an order.');
  if (!Array.isArray(selectionItems) || selectionItems.length === 0) {
    throw new Error('At least one design is required to record an order.');
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const snapshot = selectionItems.map(({ product, quantity, remarks }) => ({
    productId: product.id,
    designCode: product.designCode,
    categoryName: categoryMap.get(product.categoryId) || '',
    quantity: Number(quantity) || 1,
    remarks: remarks?.trim() || null,
    cadImageUrl: product.cadImageUrl || null,
  }));

  const totalUnits = snapshot.reduce((sum, item) => sum + item.quantity, 0);
  const now = new Date().toISOString();

  const payload = {
    client_id: clientId,
    order_date: now,
    reference_note: referenceNote?.trim() || null,
    total_designs: snapshot.length,
    total_units: totalUnits,
    items_snapshot: snapshot,
  };

  if (!isSupabaseConfigured()) {
    const orders = readLocalStore(LOCAL_ORDERS_KEY, []);
    const created = mapClientOrderFromDb({
      ...payload,
      id: `local-order-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: now,
    });
    writeLocalStore(LOCAL_ORDERS_KEY, [created, ...orders]);
    return created;
  }

  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from('client_orders')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw new Error(error.message || 'Failed to record client order.');
  return mapClientOrderFromDb(data);
}
