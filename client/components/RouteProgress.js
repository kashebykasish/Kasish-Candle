'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Thin gold bar at the top of the page during navigation.
 * Starts when an internal link is clicked (or back/forward is used) and completes when the new URL renders.
 */
export default function RouteProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState({ visible: false, width: 0 });
  const timers = useRef([]);
  const active = useRef(false);

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  const start = () => {
    if (active.current) return;
    active.current = true;
    clear();
    setState({ visible: true, width: 8 });
    // Ease towards 90% while waiting; never reaches 100% until the page is ready
    [[100, 25], [400, 45], [900, 62], [1800, 75], [3500, 85], [7000, 90]].forEach(([t, w]) =>
      timers.current.push(setTimeout(() => setState((s) => (s.visible ? { ...s, width: Math.max(s.width, w) } : s)), t)));
    timers.current.push(setTimeout(() => done(), 20000)); // safety net
  };

  const done = () => {
    if (!active.current) return;
    active.current = false;
    clear();
    setState({ visible: true, width: 100 });
    timers.current.push(setTimeout(() => setState({ visible: false, width: 0 }), 300));
  };

  // New URL rendered -> finish
  useEffect(() => { done(); }, [pathname, search]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname.startsWith('/api/')) return;
      const same = url.pathname === window.location.pathname && url.search === window.location.search;
      if (same) return; // same page or just a #hash jump
      start();
    };
    const onPop = () => start();
    const onManual = () => start();
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    window.addEventListener('kashe:navstart', onManual);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('kashe:navstart', onManual);
      clear();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[300] h-[3px]">
      <div
        className="h-full bg-gold shadow-[0_0_8px_rgba(198,164,106,0.8)]"
        style={{ width: `${state.width}%`, opacity: state.visible ? 1 : 0, transition: `width ${state.width === 100 ? 200 : 600}ms ease-out, opacity 300ms ease ${state.width === 100 ? '150ms' : '0ms'}` }}
      />
    </div>
  );
}
