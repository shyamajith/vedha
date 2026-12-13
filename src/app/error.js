'use client';

import { useEffect } from 'react';

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    console.error('Catalogue error:', error);
  }, [error]);

  return (
    <div className="min-h-dvh bg-[#12050D] text-[#F5EFE6] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#210817] border border-[#C9A227] p-6 text-center space-y-4">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#C9A227]">
          VEDHA JEWELZ
        </p>
        <h1 className="font-serif-display text-2xl">Something Interrupted This View</h1>
        <p className="text-sm text-[#F5EFE6]/75">
          {error instanceof Error && error.message
            ? error.message
            : 'A temporary connection or script reload occurred. Reload to continue.'}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="min-h-[44px] px-5 bg-[#C9A227] text-[#12050D] text-xs font-bold tracking-[0.15em] uppercase cursor-pointer"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 border border-[#F5EFE6]/30 text-xs font-semibold tracking-[0.15em] uppercase cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      </div>
    </div>
  );
}
