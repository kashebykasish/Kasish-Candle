import { safe } from '@/lib/api';
import { PageHero } from '@/components/ui';

export const metadata = { title: 'FAQ', alternates: { canonical: '/faq' } };
export const revalidate = 60;

export default async function FAQ() {
  const d = await safe('/settings/public');
  const faq = d?.settings?.content?.faq || [];
  return (
    <>
      <PageHero title="Frequently Asked Questions" />
      <div className="container-x max-w-3xl py-16">
        {faq.length ? faq.map((f, i) => (
          <details key={i} className="group border-b border-beige py-5"><summary className="cursor-pointer list-none font-serif text-xl text-espresso">{f.question}</summary><p className="mt-3 text-sm leading-relaxed text-ink/80">{f.answer}</p></details>
        )) : <p className="text-center text-ink/70">Our FAQ is being prepared. Meanwhile, <a href="/contact" className="underline">get in touch</a> and we will be happy to help.</p>}
      </div>
    </>
  );
}
