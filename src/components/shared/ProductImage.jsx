'use client';

/**
 * Displays a jewellery product image or CAD render without cropping important details,
 * or a clean neutral placeholder displaying the Design ID when no image is uploaded.
 */
export default function ProductImage({
  src,
  alt,
  designCode,
  label = null,
  className = '',
  priority = false,
}) {
  if (!src) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-[#FAF6F0] border border-[#DFD5C5] px-4 text-center ${className}`}
      >
        <div className="mb-2 h-8 w-8 border border-[#C9A227]/60 flex items-center justify-center text-[#210817]/70 text-xs font-medium tracking-widest">
          VD
        </div>
        <span className="text-xs font-semibold tracking-[0.16em] uppercase text-[#210817]/75">
          {designCode || 'NO IMAGE'}
        </span>
        <span className="mt-1 text-[11px] text-[#210817]/50">
          {label || 'Image Pending Upload'}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative flex h-full w-full items-center justify-center bg-[#FAF6F0] ${className}`}>
      <img
        src={src}
        alt={alt || designCode || 'VEDHA JEWELZ product'}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        className="max-h-full max-w-full object-contain p-2"
      />
    </div>
  );
}
