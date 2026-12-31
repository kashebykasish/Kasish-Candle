import ContentPage from '@/components/ContentPage';
export const metadata = { title: 'Our Story', alternates: { canonical: '/our-story' } };
export default function Page() { return <ContentPage title="Our Story" path="story" fallback="Fragrance is more than a scent; it is a feeling, a memory and an experience." />; }
