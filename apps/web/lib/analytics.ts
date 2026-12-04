/**
 * Lightweight analytics facade. PostHog is planned (TECH_STACK) but not wired yet —
 * events are no-ops in production until a provider is attached.
 */

type AnalyticsProps = Record<string, string | number | boolean | null | undefined>;

export type CollectionAnalyticsEvent =
  | 'collections_discovery_opened'
  | 'collection_opened'
  | 'collection_saved'
  | 'collection_unsaved'
  | 'collection_shared'
  | 'collection_search_performed'
  | 'collection_filter_applied'
  | 'collection_creator_followed'
  | 'collection_map_opened'
  | 'collection_place_opened';

type AnalyticsSink = (event: string, props?: AnalyticsProps) => void;

let sink: AnalyticsSink | null = null;

export function setAnalyticsSink(next: AnalyticsSink | null) {
  sink = next;
}

export function track(
  event: CollectionAnalyticsEvent | (string & {}),
  props?: AnalyticsProps,
): void {
  try {
    sink?.(event, props);
    if (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_ANALYTICS_DEBUG === '1') {
      console.info('[analytics]', event, props ?? {});
    }
  } catch {
    // never break UX for analytics
  }
}
