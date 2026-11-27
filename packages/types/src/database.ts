/**
 * Database type generation convention.
 *
 * After running local or linked Supabase migrations, generate types with:
 *
 *   supabase gen types typescript --local > packages/types/src/database.generated.ts
 *
 * Then re-export from this module (or replace this stub) so apps share one DB type source.
 *
 * Until generated, keep domain models in place.ts / post.ts / media.ts / user.ts.
 */

export type Database = {
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: {
      places_in_viewport: {
        Args: {
          min_lng: number;
          min_lat: number;
          max_lng: number;
          max_lat: number;
          result_limit?: number;
        };
        Returns: unknown[];
      };
    };
    Enums: {
      place_status: 'draft' | 'published' | 'archived' | 'hidden';
      post_status: 'draft' | 'published' | 'archived' | 'removed';
      post_visibility: 'public' | 'followers' | 'private';
      moderation_status: 'pending' | 'approved' | 'flagged' | 'rejected';
      media_kind: 'image' | 'video';
      media_owner_type: 'user' | 'place' | 'post';
    };
  };
};
