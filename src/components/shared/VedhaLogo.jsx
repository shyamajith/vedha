'use client';

/**
 * Renders the authentic VEDHA JEWELZ logo asset on a Warm Ivory (#F5EFE6) surface
 * so the deep-plum wordmark and rose-gold crown emblem remain crisp and legible.
 */
export default function VedhaLogo({ size = 'md', className = '' }) {
  const dimensions = {
    sm: 'h-12 px-3 py-1.5',
    md: 'h-16 px-4 py-2',
    lg: 'h-32 sm:h-36 px-8 py-4',
  };

  return (
    <span
      className={`inline-flex items-center justify-center bg-[#F5EFE6] border border-[#C9A227]/45 ${dimensions[size] || dimensions.md} ${className}`}
    >
      <img
        src="/logos/vedha-logo.svg"
        alt="VEDHA JEWELZ"
        width={330}
        height={356}
        className="h-full w-auto object-contain select-none"
        draggable={false}
      />
    </span>
  );
}
