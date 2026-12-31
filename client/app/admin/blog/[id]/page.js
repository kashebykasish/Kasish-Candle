'use client';
import PostEditor from '@/components/admin/PostEditor';
import { ErrorText, Loading, PageHeader, useLoad } from '@/components/admin/ui';

export default function EditPost({ params }) {
  const { data, error, loading } = useLoad(`/admin/blog/${params.id}`);
  return (
    <>
      <PageHeader title="Edit article" />
      {loading ? <Loading /> : error ? <ErrorText>{error}</ErrorText> : <PostEditor key={data.post._id} post={data.post} />}
    </>
  );
}
