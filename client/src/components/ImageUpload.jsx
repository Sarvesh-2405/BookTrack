import { useRef } from 'react';
import { ImagePlus, Link2, Trash2 } from 'lucide-react';

export default function ImageUpload({
  previewUrl,
  imageUrl = '',
  onImageUrlChange,
  onFileSelect,
  onRemove,
}) {
  const inputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
  };

  return (
    <div className="flex items-start gap-3.5">
      <div
        onClick={() => inputRef.current?.click()}
        className="w-20 h-28 rounded-xl border-2 border-dashed border-forest-200 bg-cream-50 flex items-center justify-center overflow-hidden cursor-pointer hover:border-forest-500 transition shrink-0"
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Book cover preview"
            className="w-full h-full object-contain bg-cream-50"
          />
        ) : (
          <div className="text-center px-2">
            <ImagePlus className="w-6 h-6 text-forest-600 mx-auto" />
            <span className="block text-[10px] font-medium text-charcoal-muted mt-1">
              Upload Cover
            </span>
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="px-3 py-1.5 rounded-xl bg-forest-50 text-forest-800 border border-forest-200 text-xs font-semibold hover:bg-forest-100 transition"
          >
            {previewUrl ? 'Change Cover' : 'Choose Image'}
          </button>
          {previewUrl && (
            <button
              type="button"
              onClick={onRemove}
              className="p-1.5 rounded-xl text-red-600 hover:bg-red-50 transition"
              title="Remove cover"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {onImageUrlChange && (
          <div className="relative">
            <Link2 className="w-3.5 h-3.5 text-charcoal-light absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => onImageUrlChange(e.target.value)}
              placeholder="Or paste image URL (https://...)"
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-surface-border bg-white text-xs focus:outline-none focus:border-forest-600"
            />
          </div>
        )}

        <p className="text-[11px] text-charcoal-light">
          Upload JPG/PNG/WebP (up to 5 MB) or paste an image URL.
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
