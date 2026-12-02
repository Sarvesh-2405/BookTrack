import { useRef } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';

export default function ImageUpload({ previewUrl, onFileSelect, onRemove }) {
  const inputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div
        onClick={() => inputRef.current?.click()}
        className="w-20 h-28 rounded-xl border-2 border-dashed border-forest-200 bg-cream-50 flex items-center justify-center overflow-hidden cursor-pointer hover:border-forest-500 transition shrink-0"
      >
        {previewUrl ? (
          <img src={previewUrl} alt="Book cover preview" className="w-full h-full object-cover" />
        ) : (
          <div className="text-center px-2">
            <ImagePlus className="w-6 h-6 text-forest-600 mx-auto" />
            <span className="block text-[10px] font-medium text-charcoal-muted mt-1">
              Upload Cover
            </span>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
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
        <p className="text-[11px] text-charcoal-light">
          JPG, PNG, or WebP up to 5 MB. Automatically optimized.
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
