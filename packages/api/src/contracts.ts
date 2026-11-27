import type { GeoBounds, Paginated, PlaceSummary, UUID } from '@hiddengems/types';

export type ListPlacesInViewportRequest = {
  bounds: GeoBounds;
  limit?: number;
  zoom?: number;
  cursor?: string;
};

export type ListPlacesInViewportResponse = Paginated<PlaceSummary>;

export type GetPlaceBySlugRequest = {
  slug: string;
};

export type ApiErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'validation_error'
  | 'conflict'
  | 'internal_error';

export type ApiError = {
  code: ApiErrorCode;
  message: string;
  details?: unknown;
};

export type ApiResult<T> = { data: T; error: null } | { data: null; error: ApiError };

export type ResourceRef = {
  id: UUID;
};
