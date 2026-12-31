'use client';
import { usePathname } from 'next/navigation';

/** Storefront header/footer/WhatsApp are hidden inside the admin panel. */
export default function SiteChrome({ header, footer, extras, children }) {
  const admin = usePathname()?.startsWith('/admin');
  if (admin) return children;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[200] focus:bg-white focus:p-3">Skip to content</a>
      {header}
      <main id="main" className="min-h-[60vh]">{children}</main>
      {footer}
      {extras}
    </>
  );
}
