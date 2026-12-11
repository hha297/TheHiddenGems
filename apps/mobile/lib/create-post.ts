import {
  commitPendingUploads,
  destroyCloudinaryAssets,
  uploadImagesTracked,
  type PickedImage,
} from '@/lib/cloudinary-upload';
import { getMobileSupabaseClient } from '@/lib/supabase';

export async function createPost(input: {
  placeId: string;
  body: string;
  photos?: PickedImage[];
}): Promise<{ id: string }> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const body = input.body.trim();
  if (!body && !(input.photos?.length)) throw new Error('empty_post');

  const uploaded = input.photos?.length
    ? await uploadImagesTracked(input.photos, `hiddengems/${user.id}/posts`)
    : [];

  try {
    const { data: post, error } = await supabase
      .from('posts')
      .insert({
        place_id: input.placeId,
        author_id: user.id,
        body: body || null,
        visibility: 'public',
        status: 'published',
        moderation_status: 'pending',
      })
      .select('id')
      .single();

    if (error || !post) throw new Error(error?.message || 'create_failed');

    if (uploaded.length > 0) {
      const rows = uploaded.map((item, index) => ({
        owner_type: 'post',
        owner_id: post.id,
        kind: 'image',
        cloudinary_public_id: item.publicId,
        url: item.secureUrl,
        width: item.width,
        height: item.height,
        mime_type: item.mimeType,
        bytes: item.bytes,
        sort_order: index,
        created_by: user.id,
      }));
      const { error: mediaError } = await supabase.from('media').insert(rows);
      if (mediaError) throw new Error(mediaError.message);
      await commitPendingUploads(uploaded.map((item) => item.publicId));
    }

    return { id: post.id as string };
  } catch (error) {
    if (uploaded.length > 0) {
      await destroyCloudinaryAssets(uploaded.map((item) => item.publicId)).catch(() => undefined);
    }
    throw error;
  }
}
