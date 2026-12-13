import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Trash2, Archive, ChevronDown, ChevronUp } from 'lucide-react';
import { booksApi, categoriesApi } from '../services/api';
import { notifySyncNeeded } from '../hooks/useLiveSync';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGE_OPTIONS, getBookCoverUrl } from '../utils/formatters';
import ImageUpload from './ImageUpload';
import ConfirmDialog from './ConfirmDialog';

function createEmptyVariant(defaultThreshold = 5) {
  return {
    language: 'Hindi',
    edition: '',
    sellingPrice: '',
    purchaseCost: '',
    stockQuantity: '',
    lowStockThreshold: defaultThreshold,
    isbn: '',
    sku: '',
  };
}

export default function BookFormModal({ open, book, onClose, onSaved }) {
  const { shop } = useAuth();
  const { showToast } = useToast();

  const isEdit = Boolean(book?.id);
  const defaultThreshold = shop?.defaultLowStockThreshold ?? 5;

  const [categories, setCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [coverFile, setCoverFile] = useState(null);
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [variants, setVariants] = useState([createEmptyVariant(defaultThreshold)]);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const archivingRef = useRef(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);

  useEffect(() => {
    if (!open) return;
    categoriesApi
      .list()
      .then(setCategories)
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (book) {
      setTitle(book.title || '');
      setAuthor(book.author || '');
      setDescription(book.description || '');
      setCategoryId(book.categoryId || '');
      setCoverFile(null);
      const isRemoteUrl =
        book.coverImage &&
        (book.coverImage.startsWith('http://') || book.coverImage.startsWith('https://'));
      setCoverImageUrl(isRemoteUrl ? book.coverImage : '');
      setPreviewUrl(getBookCoverUrl(book.coverImage));
      setRemoveCover(false);
      setVariants(
        book.variants?.length
          ? book.variants.map((v) => ({
              id: v.id,
              language: v.language,
              edition: v.edition || '',
              sellingPrice: String(v.sellingPrice),
              purchaseCost: v.purchaseCost !== null && v.purchaseCost !== undefined ? String(v.purchaseCost) : '',
              stockQuantity: String(v.stockQuantity),
              initialStockQuantity: Number(v.stockQuantity),
              lowStockThreshold: v.lowStockThreshold ?? defaultThreshold,
              isbn: v.isbn || '',
              sku: v.sku || '',
            }))
          : [createEmptyVariant(defaultThreshold)]
      );
      const hasOptional =
        Boolean(book.author || book.description) ||
        (book.variants || []).some(
          (v) => v.edition || v.purchaseCost !== null || v.isbn || v.sku
        );
      setShowMoreDetails(hasOptional);
    } else {
      setTitle('');
      setAuthor('');
      setDescription('');
      setCategoryId('');
      setCoverFile(null);
      setCoverImageUrl('');
      setPreviewUrl(null);
      setRemoveCover(false);
      setVariants([createEmptyVariant(defaultThreshold)]);
      setShowMoreDetails(false);
    }
  }, [open, book, defaultThreshold]);

  if (!open) return null;

  const handleFileSelect = (file) => {
    setCoverFile(file);
    setCoverImageUrl('');
    setRemoveCover(false);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleImageUrlChange = (url) => {
    setCoverImageUrl(url);
    setCoverFile(null);
    setRemoveCover(false);
    const trimmed = url.trim();
    if (/^https?:\/\/\S+$/i.test(trimmed)) {
      setPreviewUrl(trimmed);
    } else if (!trimmed) {
      setPreviewUrl(book?.coverImage && !book.coverImage.startsWith('http') ? getBookCoverUrl(book.coverImage) : null);
    }
  };

  const handleRemoveCover = () => {
    setCoverFile(null);
    setCoverImageUrl('');
    setPreviewUrl(null);
    setRemoveCover(true);
  };

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const created = await categoriesApi.create(newCategoryName.trim());
      setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setCategoryId(created.id);
      setNewCategoryName('');
      setShowNewCat(false);
      showToast(`Category "${created.name}" created.`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updateVariantField = (idx, field, value) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v)));
  };

  const handleAddVariant = () => {
    const used = new Set(variants.map((v) => v.language));
    const nextLang = LANGUAGE_OPTIONS.find((l) => !used.has(l)) || 'English';
    setVariants((prev) => [...prev, { ...createEmptyVariant(defaultThreshold), language: nextLang }]);
  };

  const handleRemoveVariant = (idx) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    if (!title.trim()) {
      showToast('Book title is required.', 'error');
      return;
    }

    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      if (!v.language.trim()) {
        showToast(`Language is required for variant #${i + 1}.`, 'error');
        return;
      }
      if (!v.sellingPrice || Number(v.sellingPrice) <= 0) {
        showToast(`Valid selling price is required for ${v.language}.`, 'error');
        return;
      }
      if (v.stockQuantity === '' || Number(v.stockQuantity) < 0) {
        showToast(`Valid initial stock quantity is required for ${v.language}.`, 'error');
        return;
      }
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('author', author.trim());
    formData.append('description', description.trim());
    formData.append('categoryId', categoryId);
    if (isEdit && book?.updatedAt) {
      formData.append('expectedUpdatedAt', book.updatedAt);
    }
    if (coverFile) {
      formData.append('coverImage', coverFile);
    } else if (coverImageUrl.trim()) {
      formData.append('coverImageUrl', coverImageUrl.trim());
    }
    if (removeCover) formData.append('removeCover', 'true');
    formData.append(
      'variants',
      JSON.stringify(
        variants.map((v) => {
          const parsedStock = Number(v.stockQuantity);
          const includeStock = !v.id || parsedStock !== v.initialStockQuantity;
          return {
            ...(v.id ? { id: v.id } : {}),
            language: v.language,
            edition: v.edition,
            sellingPrice: Number(v.sellingPrice),
            purchaseCost: v.purchaseCost === '' ? null : Number(v.purchaseCost),
            ...(includeStock ? { stockQuantity: parsedStock } : {}),
            lowStockThreshold: Number(v.lowStockThreshold) || 0,
            isbn: v.isbn,
            sku: v.sku,
          };
        })
      )
    );

    savingRef.current = true;
    setSaving(true);
    try {
      const saved = isEdit
        ? await booksApi.update(book.id, formData)
        : await booksApi.create(formData);
      showToast(isEdit ? 'Book updated successfully.' : 'Book added to inventory!');
      notifySyncNeeded();
      onSaved(saved);
      onClose();
    } catch (err) {
      notifySyncNeeded();
      showToast(err.message || 'Failed to save book.', 'error');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (archivingRef.current) return;
    archivingRef.current = true;
    setArchiving(true);
    try {
      await booksApi.archive(book.id);
      showToast('Book archived. Past sales records remain intact.');
      setConfirmArchive(false);
      notifySyncNeeded();
      onSaved();
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      archivingRef.current = false;
      setArchiving(false);
    }
  };

  return createPortal(
    <>
      <div className="fixed inset-0 z-[9990] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[1px] p-0 sm:p-4">
        <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-surface-border max-h-[92vh] flex flex-col animate-fade-up">
          <div className="px-5 py-4 border-b border-surface-border flex items-center justify-between shrink-0">
            <div>
              <h2 className="text-lg font-bold text-charcoal">
                {isEdit ? 'Edit Book & Language Variants' : 'Add New Book'}
              </h2>
              <p className="text-xs text-charcoal-muted">
                Manage title details and independent stock/pricing per language.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-charcoal-light hover:bg-gray-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
            <ImageUpload
              previewUrl={previewUrl}
              imageUrl={coverImageUrl}
              onImageUrlChange={handleImageUrlChange}
              onFileSelect={handleFileSelect}
              onRemove={handleRemoveCover}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-charcoal mb-1">
                  Book Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Bhagavad Gita"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:outline-none focus:border-forest-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-charcoal">Category</label>
                  <button
                    type="button"
                    onClick={() => setShowNewCat((s) => !s)}
                    className="text-[11px] font-semibold text-forest-700 hover:underline"
                  >
                    {showNewCat ? 'Cancel' : '+ New Category'}
                  </button>
                </div>
                {showNewCat ? (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Category name"
                      className="flex-1 px-3 py-2 rounded-xl border border-surface-border text-sm focus:outline-none focus:border-forest-600"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      className="px-3 py-2 rounded-xl bg-forest-800 text-white text-xs font-semibold"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm bg-white focus:outline-none focus:border-forest-600"
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowMoreDetails((s) => !s)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-forest-800 hover:underline"
                >
                  {showMoreDetails ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>
                    {showMoreDetails
                      ? 'Hide Optional Details'
                      : 'More Details (Author, Edition, ISBN, Cost — Optional)'}
                  </span>
                </button>
              </div>

              {showMoreDetails && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-charcoal mb-1">
                      Author Name
                    </label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="e.g. Gita Press / Author"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-surface-border text-sm focus:outline-none focus:border-forest-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-charcoal mb-1">
                      Description (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Short note about edition, binding, or contents..."
                      className="w-full px-3.5 py-2 rounded-xl border border-surface-border text-sm focus:outline-none focus:border-forest-600"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="pt-2 border-t border-surface-border space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-charcoal">Language Editions & Stock</h3>
                  <p className="text-xs text-charcoal-muted">
                    Each language tracks its own price and inventory count.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddVariant}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-forest-50 text-forest-800 border border-forest-200 text-xs font-bold hover:bg-forest-100 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Variant
                </button>
              </div>

              <div className="space-y-3">
                {variants.map((variant, idx) => (
                  <div
                    key={variant.id || idx}
                    className="p-3.5 rounded-2xl bg-cream-50/70 border border-cream-200 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-forest-800">
                        Variant #{idx + 1}
                      </span>
                      {variants.length > 1 && !variant.id && (
                        <button
                          type="button"
                          onClick={() => handleRemoveVariant(idx)}
                          className="p-1 rounded-lg text-red-600 hover:bg-red-50"
                          title="Remove variant"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-charcoal-muted mb-1">
                          Language *
                        </label>
                        <select
                          value={variant.language}
                          onChange={(e) => updateVariantField(idx, 'language', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-surface-border bg-white text-xs font-medium"
                        >
                          {LANGUAGE_OPTIONS.map((lang) => (
                            <option key={lang} value={lang}>
                              {lang}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-charcoal-muted mb-1">
                          Selling Price (₹) *
                        </label>
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          required
                          value={variant.sellingPrice}
                          onChange={(e) => updateVariantField(idx, 'sellingPrice', e.target.value)}
                          placeholder="150"
                          className="w-full px-3 py-2 rounded-xl border border-surface-border bg-white text-xs font-medium"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-charcoal-muted mb-1">
                          Stock Qty *
                        </label>
                        <input
                          type="number"
                          min="0"
                          required
                          value={variant.stockQuantity}
                          onChange={(e) => updateVariantField(idx, 'stockQuantity', e.target.value)}
                          placeholder="12"
                          className="w-full px-3 py-2 rounded-xl border border-surface-border bg-white text-xs font-medium"
                        />
                      </div>

                      {showMoreDetails && (
                        <>
                          <div>
                            <label className="block text-[11px] font-semibold text-charcoal-muted mb-1">
                              Edition (Opt.)
                            </label>
                            <input
                              type="text"
                              value={variant.edition}
                              onChange={(e) => updateVariantField(idx, 'edition', e.target.value)}
                              placeholder="Pocket / Hardcover"
                              className="w-full px-3 py-2 rounded-xl border border-surface-border bg-white text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-charcoal-muted mb-1">
                              Purchase Cost (Opt.)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={variant.purchaseCost}
                              onChange={(e) =>
                                updateVariantField(idx, 'purchaseCost', e.target.value)
                              }
                              placeholder="95"
                              className="w-full px-3 py-2 rounded-xl border border-surface-border bg-white text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-charcoal-muted mb-1">
                              Low Stock Alert
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={variant.lowStockThreshold}
                              onChange={(e) =>
                                updateVariantField(idx, 'lowStockThreshold', e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl border border-surface-border bg-white text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-charcoal-muted mb-1">
                              ISBN / Barcode
                            </label>
                            <input
                              type="text"
                              value={variant.isbn}
                              onChange={(e) => updateVariantField(idx, 'isbn', e.target.value)}
                              placeholder="978..."
                              className="w-full px-3 py-2 rounded-xl border border-surface-border bg-white text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-charcoal-muted mb-1">
                              SKU (Opt.)
                            </label>
                            <input
                              type="text"
                              value={variant.sku}
                              onChange={(e) => updateVariantField(idx, 'sku', e.target.value)}
                              placeholder="GITA-HI-01"
                              className="w-full px-3 py-2 rounded-xl border border-surface-border bg-white text-xs"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-surface-border flex flex-wrap items-center justify-between gap-2">
              {isEdit ? (
                <button
                  type="button"
                  onClick={() => setConfirmArchive(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition"
                >
                  <Archive className="w-4 h-4" />
                  Archive Book
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-surface-border text-sm font-semibold text-charcoal hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-forest-800 hover:bg-forest-900 text-white text-sm font-bold shadow-sm disabled:opacity-60 transition"
                >
                  {saving ? 'Saving...' : 'Save Book'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <ConfirmDialog
        open={confirmArchive}
        title="Archive this book?"
        message="This removes the book from active inventory while preserving all past sales and receipts."
        confirmLabel="Archive Book"
        loading={archiving}
        onConfirm={handleArchive}
        onCancel={() => setConfirmArchive(false)}
      />
    </>,
    document.body
  );
}
