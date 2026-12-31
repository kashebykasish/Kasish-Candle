/** KASHÉ logo loader: a flickering flame above the wordmark. Respects reduced-motion settings. */
export default function BrandLoader({ label = 'Loading', compact = false }) {
  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center text-center ${compact ? 'py-16' : 'min-h-[60vh] py-24'}`}>
      <svg viewBox="0 0 40 60" width={compact ? 22 : 30} height={compact ? 33 : 45} aria-hidden="true" className="kashe-flame">
        <path d="M20 2C24 14 34 22 34 36c0 11-6.5 20-14 20S6 47 6 36c0-8 5-13 8-19 1 6 3 9 6 10-2-8 0-17 0-25z" fill="#C6A46A" />
        <path d="M20 30c2 5 6 8 6 14 0 5-2.8 8-6 8s-6-3-6-8c0-4 2.5-6 4-9 .4 2.5 1 3.5 2 4-.6-3 0-6 0-9z" fill="#F4EBDD" opacity=".85" />
      </svg>
      <span className={`mt-4 font-serif tracking-[0.3em] text-espresso ${compact ? 'text-xl' : 'text-3xl'}`}>KASHÉ</span>
      <span className="kashe-shimmer mt-2 block h-px w-16 bg-gold" aria-hidden="true" />
      <span className="sr-only">{label}…</span>
    </div>
  );
}
