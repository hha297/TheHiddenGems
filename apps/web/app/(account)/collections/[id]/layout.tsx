import type { Metadata } from 'next';
import {
  collectionSeoDescription,
  fetchCollectionSeoById,
  isCollectionIndexable,
} from '@/lib/seo-content';
import { buildSocialMetadata, noIndexMetadata } from '@/lib/seo';

type CollectionLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: CollectionLayoutProps): Promise<Metadata> {
  const { id } = await params;
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return { title: 'Collection' };
  }

  try {
    const collection = await fetchCollectionSeoById(id);
    if (!collection) return noIndexMetadata('Collection');

    const indexable = isCollectionIndexable(collection);
    // Unlisted/private must never be indexed even if the URL is known.
    return buildSocialMetadata({
      title: collection.name,
      description: collectionSeoDescription(collection),
      path: `/collections/${collection.id}`,
      imageUrl: collection.cover_image_url,
      type: 'website',
      indexable,
    });
  } catch {
    return { title: 'Collection' };
  }
}

export default function CollectionDetailLayout({ children }: CollectionLayoutProps) {
  return children;
}
