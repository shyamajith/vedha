import { getSupabaseBrowserClient } from './client';
import { isSupabaseConfigured, SUPABASE_BUCKET } from './config';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml'];
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export function resolveImageMimeType(file) {
  if (!file) return '';
  if (file.type && ALLOWED_TYPES.includes(file.type.toLowerCase())) {
    return file.type.toLowerCase();
  }
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.avif')) return 'image/avif';
  if (name.endsWith('.svg')) return 'image/svg+xml';
  return file.type || '';
}

export function validateImageFile(file) {
  if (!file) return 'No file selected.';
  const mime = resolveImageMimeType(file);
  if (!ALLOWED_TYPES.includes(mime)) {
    return `Unsupported file format (${file.name}). Please upload JPG, PNG, WebP, AVIF, or SVG.`;
  }
  if (file.size > MAX_FILE_BYTES) {
    return `${file.name} exceeds 10 MB limit.`;
  }
  return null;
}

function sanitizeFileName(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
}

/**
 * Upload an image file to Supabase Storage (or temporary local data URL if Supabase is not configured).
 */
export async function uploadCatalogueImage(file, folder = 'products') {
  const err = validateImageFile(file);
  if (err) {
    throw new Error(err);
  }

  const contentType = resolveImageMimeType(file);

  if (!isSupabaseConfigured()) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });
    return { url: dataUrl, path: null, isLocalFallback: true };
  }

  const supabase = getSupabaseBrowserClient();
  const safeName = sanitizeFileName(file.name || 'image.jpg');
  const uniquePrefix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const storagePath = `${folder}/${uniquePrefix}-${safeName}`;

  const { error } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType,
    });

  if (error) {
    throw new Error(error.message || 'Image upload failed.');
  }

  const { data } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(storagePath);
  return { url: data.publicUrl, path: storagePath, isLocalFallback: false };
}

/**
 * Extract Supabase Storage object path from a public URL and delete it if it belongs to our bucket.
 */
export async function deleteCatalogueImageByUrl(publicUrl) {
  if (!publicUrl || !isSupabaseConfigured()) return;
  const marker = `/storage/v1/object/public/${SUPABASE_BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return;

  const objectPath = decodeURIComponent(publicUrl.slice(idx + marker.length));
  if (!objectPath) return;

  const supabase = getSupabaseBrowserClient();
  await supabase.storage.from(SUPABASE_BUCKET).remove([objectPath]);
}
