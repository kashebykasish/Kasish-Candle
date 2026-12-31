import BrandLoader from '@/components/BrandLoader';

// Shown inside the admin shell (side panel stays visible) while an admin page loads
export default function AdminLoading() {
  return <BrandLoader compact />;
}
