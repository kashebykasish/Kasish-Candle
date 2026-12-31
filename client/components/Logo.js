import Link from 'next/link';

export default function Logo({ light = false, size = 'md' }) {
  const color = light ? 'text-ivory' : 'text-espresso';
  return (
    <Link href="/" aria-label="KASHÉ – home" className="inline-block text-center leading-none">
      <span className={`font-serif ${size === 'lg' ? 'text-5xl' : 'text-3xl'} tracking-[0.3em] ${color}`}>KASHÉ</span>
      <span className="mt-1 block text-[8px] uppercase tracking-[0.35em] text-gold">The Art of Scent</span>
    </Link>
  );
}
