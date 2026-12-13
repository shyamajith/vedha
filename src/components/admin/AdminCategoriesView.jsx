'use client';

import { useState } from 'react';
import { Check, Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  createCategory,
  reassignCategoryAndDelete,
  updateCategory,
} from '@/lib/inventory/service';
import { deleteCatalogueImageByUrl, uploadCatalogueImage } from '@/lib/supabase/storage';

export default function AdminCategoriesView({ categories, products, onRefresh }) {
  const [newName, setNewName] = useState('');
  const [newOrder, setNewOrder] = useState(categories.length + 1);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingNew, setUploadingNew] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({
    name: '',
    displayOrder: 0,
    isActive: true,
    imageUrl: '',
  });
  const [uploadingEdit, setUploadingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignToId, setReassignToId] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const productCountByCat = new Map();
  for (const p of products) {
    productCountByCat.set(p.categoryId, (productCountByCat.get(p.categoryId) || 0) + 1);
  }

  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      await createCategory({
        name: newName,
        displayOrder: Number(newOrder) || 0,
        imageUrl: newImageUrl || null,
        isActive: true,
      });
      setNewName('');
      setNewImageUrl('');
      setNewOrder(categories.length + 2);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to add category.');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setEditDraft({
      name: cat.name,
      displayOrder: cat.displayOrder,
      isActive: cat.isActive,
      imageUrl: cat.imageUrl || '',
    });
    setErrorMsg('');
  };

  const handleSaveEdit = async (catId) => {
    setBusy(true);
    setErrorMsg('');
    try {
      await updateCategory(catId, {
        name: editDraft.name,
        displayOrder: Number(editDraft.displayOrder) || 0,
        isActive: editDraft.isActive,
        imageUrl: editDraft.imageUrl || null,
      });
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to update category.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (cat) => {
    setBusy(true);
    setErrorMsg('');
    try {
      await updateCategory(cat.id, {
        name: cat.name,
        displayOrder: cat.displayOrder,
        isActive: !cat.isActive,
        imageUrl: cat.imageUrl,
      });
      await onRefresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to toggle category visibility.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadCategoryImage = async (file, target) => {
    if (!file) return;
    setErrorMsg('');
    if (target === 'new') setUploadingNew(true);
    else setUploadingEdit(true);

    try {
      const { url } = await uploadCatalogueImage(file, 'categories');
      if (target === 'new') {
        setNewImageUrl(url);
      } else {
        setEditDraft((prev) => ({ ...prev, imageUrl: url }));
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Category image upload failed.');
    } finally {
      setUploadingNew(false);
      setUploadingEdit(false);
    }
  };

  const requestDelete = (cat) => {
    const count = productCountByCat.get(cat.id) || 0;
    const alternatives = categories.filter((c) => c.id !== cat.id);
    if (count > 0 && alternatives.length === 0) {
      setErrorMsg('Cannot delete the only category while products are assigned to it.');
      return;
    }
    setDeleteTarget({ cat, count });
    setReassignToId(alternatives[0]?.id || '');
    setErrorMsg('');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await reassignCategoryAndDelete(
        deleteTarget.cat.id,
        deleteTarget.count > 0 ? reassignToId : null
      );
      if (deleteTarget.cat.imageUrl) {
        await deleteCatalogueImageByUrl(deleteTarget.cat.imageUrl).catch(() => {});
      }
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to delete category.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#C9A227]/30 pb-5">
        <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#C9A227]">
          CATALOGUE STRUCTURE
        </p>
        <h1 className="font-serif-display text-3xl text-[#F5EFE6]">Manage Categories</h1>
      </div>

      {errorMsg && (
        <div role="alert" className="bg-[#210817] border border-[#C9A227] p-3.5 text-sm text-[#F5EFE6]">
          {errorMsg}
        </div>
      )}

      {/* Add Category Card */}
      <form
        onSubmit={handleCreate}
        className="bg-[#F5EFE6] text-[#210817] border border-[#C9A227]/50 p-5 sm:p-6 space-y-4"
      >
        <h2 className="font-serif-display text-2xl text-[#210817]">Add Category</h2>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
          <div className="sm:col-span-5">
            <label
              htmlFor="new-cat-name"
              className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1"
            >
              Category Name *
            </label>
            <input
              id="new-cat-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Chokers, Mangalsutras"
              className="h-11 w-full bg-[#FAF6F0] border border-[#210817]/25 px-3 text-sm text-[#210817]"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="new-cat-order"
              className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-[#210817]/75 mb-1"
            >
              Display Order
            </label>
            <input
              id="new-cat-order"
              type="number"
              value={newOrder}
              onChange={(e) => setNewOrder(e.target.value)}
              className="h-11 w-full bg-[#FAF6F0] border border-[#210817]/25 px-3 text-sm text-[#210817]"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="inline-flex w-full items-center justify-center gap-2 h-11 px-3 border border-[#210817]/30 bg-[#FAF6F0] text-xs font-semibold tracking-[0.12em] uppercase cursor-pointer hover:bg-[#DFD5C5]/50">
              <Upload className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
              {uploadingNew ? 'Uploading...' : newImageUrl ? 'Image Attached' : 'Optional Image'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={uploadingNew}
                onChange={(e) => handleUploadCategoryImage(e.target.files?.[0], 'new')}
              />
            </label>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={busy || uploadingNew}
              className="w-full h-11 bg-[#210817] text-[#F5EFE6] border border-[#C9A227] text-xs font-semibold tracking-[0.16em] uppercase hover:bg-[#471E37] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
              Add
            </button>
          </div>
        </div>
      </form>

      {/* Safe Delete Reassignment Prompt */}
      {deleteTarget && (
        <div className="bg-[#210817] text-[#F5EFE6] border border-[#C9A227] p-5 space-y-4">
          <h2 className="font-serif-display text-2xl">
            Delete Category: {deleteTarget.cat.name}
          </h2>
          {deleteTarget.count > 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-[#F5EFE6]/85">
                This category currently contains <strong>{deleteTarget.count}</strong> product
                record(s). Select another category to reassign them before deletion:
              </p>
              <select
                value={reassignToId}
                onChange={(e) => setReassignToId(e.target.value)}
                aria-label="Reassign products to category"
                className="h-11 w-full max-w-sm bg-[#12050D] border border-[#C9A227] px-3 text-sm text-[#F5EFE6]"
              >
                {categories
                  .filter((c) => c.id !== deleteTarget.cat.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <p className="text-sm text-[#F5EFE6]/85">
              This category has 0 products and can be removed safely.
            </p>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={confirmDelete}
              disabled={busy}
              className="min-h-[44px] px-5 bg-[#C9A227] text-[#12050D] text-xs font-bold tracking-[0.15em] uppercase cursor-pointer"
            >
              {busy ? 'Processing...' : 'Confirm Delete'}
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="min-h-[44px] px-5 border border-[#F5EFE6]/35 text-xs font-semibold tracking-[0.15em] uppercase cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Categories Table */}
      <div className="bg-[#F5EFE6] text-[#210817] border border-[#C9A227]/50 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-[#FAF6F0] border-b border-[#DFD5C5] text-[11px] font-bold tracking-[0.14em] uppercase text-[#210817]/75">
              <th className="py-3 px-4">Order</th>
              <th className="py-3 px-4">Image</th>
              <th className="py-3 px-4">Category Name</th>
              <th className="py-3 px-4">Products</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => {
              const isEditing = editingId === cat.id;
              const prodCount = productCountByCat.get(cat.id) || 0;

              return (
                <tr key={cat.id} className="border-b border-[#DFD5C5]/75 hover:bg-[#FAF6F0]">
                  <td className="py-3 px-4 w-24">
                    {isEditing ? (
                      <input
                        type="number"
                        value={editDraft.displayOrder}
                        onChange={(e) =>
                          setEditDraft((prev) => ({ ...prev, displayOrder: e.target.value }))
                        }
                        className="h-9 w-20 bg-[#FAF6F0] border border-[#210817]/30 px-2 text-sm"
                      />
                    ) : (
                      cat.displayOrder
                    )}
                  </td>
                  <td className="py-3 px-4 w-28">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <label className="px-2.5 py-1.5 bg-[#210817] text-[#F5EFE6] text-[11px] font-semibold uppercase cursor-pointer">
                          {uploadingEdit ? '...' : 'Upload'}
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => handleUploadCategoryImage(e.target.files?.[0], 'edit')}
                          />
                        </label>
                        {editDraft.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setEditDraft((prev) => ({ ...prev, imageUrl: '' }))}
                            className="text-xs underline cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    ) : cat.imageUrl ? (
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="h-10 w-14 object-contain border border-[#DFD5C5] bg-[#FAF6F0]"
                      />
                    ) : (
                      <span className="text-xs text-[#210817]/45">None</span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-semibold">
                    {isEditing ? (
                      <input
                        type="text"
                        value={editDraft.name}
                        onChange={(e) =>
                          setEditDraft((prev) => ({ ...prev, name: e.target.value }))
                        }
                        className="h-9 w-full max-w-xs bg-[#FAF6F0] border border-[#210817]/30 px-2.5 text-sm"
                      />
                    ) : (
                      cat.name
                    )}
                  </td>
                  <td className="py-3 px-4">{prodCount}</td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(cat)}
                      disabled={busy}
                      className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider border cursor-pointer ${
                        cat.isActive
                          ? 'bg-[#210817] text-[#F5EFE6] border-[#210817]'
                          : 'bg-transparent text-[#210817]/65 border-[#210817]/30'
                      }`}
                    >
                      {cat.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {isEditing ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(cat.id)}
                          disabled={busy || uploadingEdit}
                          className="h-9 px-3 bg-[#210817] text-[#F5EFE6] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden="true" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="h-9 px-2.5 border border-[#210817]/30 text-xs cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(cat)}
                          className="h-9 px-3 border border-[#210817]/30 text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#210817] hover:text-[#F5EFE6] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDelete(cat)}
                          aria-label={`Delete category ${cat.name}`}
                          className="h-9 px-2.5 border border-[#210817]/25 text-xs hover:bg-[#210817] hover:text-[#F5EFE6] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
