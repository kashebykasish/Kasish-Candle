import { safe } from '@/lib/api';
import { PageHero } from './ui';

export const revalidate = 60;

/** Renders admin-managed content. Legal text is never invented: until the admin publishes it, a notice is shown. */
export default async function ContentPage({ title, path, fallback }) {
  const d = await safe('/settings/public');
  const text = path.split('.').reduce((o, k) => o?.[k], d?.settings?.content) || '';
  return (
    <>
      <PageHero title={title} />
      <div className="container-x max-w-3xl py-16">
        {text ? (
          <div className="space-y-5 leading-relaxed text-ink/85">{text.split(/\n{2,}/).map((para, i) => <p key={i} className="whitespace-pre-line">{para}</p>)}</div>
        ) : fallback ? <p className="text-center text-lg leading-relaxed text-ink/80">{fallback}</p>
          : <p className="text-center text-ink/70">This page will be published shortly. For any questions, please <a href="/contact" className="underline">contact us</a>.</p>}
      </div>
    </>
  );
}
