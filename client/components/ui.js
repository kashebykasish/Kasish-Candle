import Link from 'next/link';

export function SectionHeading({ eyebrow, title, children, center = true }) {
  return (
    <div className={`mb-12 ${center ? 'text-center' : ''}`}>
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <h2 className="text-3xl uppercase tracking-[0.12em] md:text-4xl">{title}</h2>
      {children && <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink/70">{children}</p>}
    </div>
  );
}

export function EmptyState({ title, text, cta }) {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <div className="mx-auto mb-6 h-px w-16 bg-gold" />
      <h3 className="text-2xl">{title}</h3>
      {text && <p className="mt-3 text-sm leading-relaxed text-ink/70">{text}</p>}
      {cta && <Link href={cta[1]} className="btn-outline mt-8">{cta[0]}</Link>}
    </div>
  );
}

export function ProductSkeletons({ n = 8 }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i}><div className="skeleton aspect-[4/5]" /><div className="skeleton mx-auto mt-4 h-4 w-2/3" /><div className="skeleton mx-auto mt-2 h-3 w-1/3" /></div>
      ))}
    </div>
  );
}

export function PageHero({ title, subtitle }) {
  return (
    <div className="border-b border-beige/70 bg-ivory py-16 text-center">
      <div className="container-x"><h1 className="text-4xl uppercase tracking-[0.15em] md:text-5xl">{title}</h1>{subtitle && <p className="mx-auto mt-4 max-w-xl text-sm text-ink/70">{subtitle}</p>}</div>
    </div>
  );
}
