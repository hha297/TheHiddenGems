'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Coordinates } from '@hiddengems/types';
import type { RouteTravelMode } from '@hiddengems/api/mapbox';
import { Button } from '@/components/ui/button';
import {
  computeCollectionRouteMetrics,
  formatDistanceKm,
  formatDurationMinutes,
  invalidateCollectionRouteMetricsCache,
  type CollectionRouteMetrics,
} from '@/lib/collection-route-metrics';
import {
  applyCollectionPlaceOrder,
  buildItineraryExportText,
  createItineraryDay,
  deleteItineraryDay,
  fetchCollectionItinerary,
  setDayPlaces,
  updateItineraryDay,
  type ItineraryDay,
} from '@/lib/collection-itinerary';
import { fetchCollectionMapPlaces } from '@/lib/collections';
import { proposeOptimizedPlaceOrder } from '@/lib/route-optimize';
import { cn } from '@/lib/utils';

type TripPlace = {
  id: string;
  name: string;
};

type CollectionTripPanelProps = {
  collectionId: string;
  collectionTitle: string;
  places: TripPlace[];
  isOwner: boolean;
  mapboxToken: string;
  onOrderApplied?: (placeIds: string[]) => void;
};

export function CollectionTripPanel({
  collectionId,
  collectionTitle,
  places,
  isOwner,
  mapboxToken,
  onOrderApplied,
}: CollectionTripPanelProps) {
  const { t, i18n } = useTranslation(['places', 'common']);
  const [mode, setMode] = useState<RouteTravelMode | 'auto'>('auto');
  const [metrics, setMetrics] = useState<CollectionRouteMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [proposedOrder, setProposedOrder] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [coordsById, setCoordsById] = useState<Map<string, Coordinates>>(new Map());

  const placeNameById = useMemo(
    () => new Map(places.map((p) => [p.id, p.name] as const)),
    [places],
  );
  const placeIdsKey = places.map((p) => p.id).join(',');

  const routedStops = useMemo(
    () =>
      places.map((p) => ({
        placeId: p.id,
        coordinates: coordsById.get(p.id) ?? null,
      })),
    [places, coordsById],
  );

  useEffect(() => {
    let cancelled = false;
    void fetchCollectionItinerary(collectionId)
      .then((next) => {
        if (!cancelled) setDays(next);
      })
      .catch(() => {
        if (!cancelled) setDays([]);
      });
    return () => {
      cancelled = true;
    };
  }, [collectionId]);

  useEffect(() => {
    let cancelled = false;
    void fetchCollectionMapPlaces(collectionId)
      .then((mapPlaces) => {
        if (cancelled) return;
        const next = new Map<string, Coordinates>();
        for (const place of mapPlaces) {
          if (place.coordinates) next.set(place.id, place.coordinates);
        }
        setCoordsById(next);
      })
      .catch(() => {
        if (!cancelled) setCoordsById(new Map());
      });
    return () => {
      cancelled = true;
    };
  }, [collectionId, placeIdsKey]);

  useEffect(() => {
    if (!mapboxToken || places.length < 2) {
      setMetrics(null);
      return;
    }
    const abort = new AbortController();
    setMetricsLoading(true);
    void computeCollectionRouteMetrics(routedStops, {
      accessToken: mapboxToken,
      mode,
      signal: abort.signal,
    })
      .then((next) => setMetrics(next))
      .catch(() => setMetrics(null))
      .finally(() => setMetricsLoading(false));
    return () => abort.abort();
  }, [routedStops, mapboxToken, mode, places.length]);

  function proposeOptimize() {
    const result = proposeOptimizedPlaceOrder(routedStops, {
      startPlaceId: places[0]?.id,
    });
    setProposedOrder(result.placeIds);
  }

  async function applyOptimize() {
    if (!proposedOrder || !isOwner) return;
    setBusy(true);
    setError(null);
    try {
      await applyCollectionPlaceOrder(collectionId, proposedOrder);
      invalidateCollectionRouteMetricsCache();
      onOrderApplied?.(proposedOrder);
      setProposedOrder(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'optimize_failed');
    } finally {
      setBusy(false);
    }
  }

  async function addDay() {
    if (!isOwner) return;
    setBusy(true);
    try {
      const day = await createItineraryDay(collectionId);
      setDays((prev) => [...prev, day]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'day_failed');
    } finally {
      setBusy(false);
    }
  }

  async function assignPlaceToDay(dayId: string, placeId: string) {
    if (!isOwner) return;
    const day = days.find((d) => d.id === dayId);
    if (!day) return;
    const nextIds = day.placeIds.includes(placeId)
      ? day.placeIds
      : [...day.placeIds, placeId];
    setBusy(true);
    try {
      await setDayPlaces(dayId, nextIds);
      setDays((prev) =>
        prev.map((d) => (d.id === dayId ? { ...d, placeIds: nextIds } : d)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'assign_failed');
    } finally {
      setBusy(false);
    }
  }

  function exportItinerary() {
    const text = buildItineraryExportText({
      collectionTitle,
      metricsSummary: metrics
        ? `${formatDistanceKm(metrics.totalDistanceMeters, i18n.language)} · ${formatDurationMinutes(metrics.totalDurationSeconds, i18n.language)}`
        : null,
      days:
        days.length > 0
          ? days.map((d) => ({
              title: d.title,
              dayIndex: d.dayIndex,
              placeNames: d.placeIds
                .map((id) => placeNameById.get(id))
                .filter(Boolean) as string[],
            }))
          : [
              {
                title: t('places:fullRoute', { defaultValue: 'Full route' }),
                dayIndex: 1,
                placeNames: places.map((p) => p.name),
              },
            ],
    });
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${collectionTitle.replace(/[^\w\-]+/g, '_').slice(0, 40) || 'itinerary'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    if (navigator.share) {
      void navigator.share({ title: collectionTitle, text }).catch(() => undefined);
    }
  }

  return (
    <section className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <h2 className="text-sm font-semibold tracking-wide text-[var(--color-muted)] uppercase">
        {t('places:tripPlanning', { defaultValue: 'Trip planning' })}
      </h2>

      <div className="mt-3 flex flex-wrap gap-2">
        {(['auto', 'walking', 'driving'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setMode(value)}
            className={cn(
              'h-8 rounded-[var(--radius-sm)] border px-2.5 text-xs font-semibold',
              mode === value
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'border-[var(--color-border)] text-[var(--color-body)]',
            )}
          >
            {value === 'auto'
              ? t('places:modeAuto', { defaultValue: 'Auto' })
              : value === 'walking'
                ? t('places:directionsWalking')
                : t('places:directionsDriving')}
          </button>
        ))}
      </div>

      <div className="mt-3 text-sm text-[var(--color-body)]">
        {metricsLoading ? (
          t('common:loading')
        ) : metrics ? (
          <>
            <p className="font-semibold text-[var(--color-ink)]">
              {formatDistanceKm(metrics.totalDistanceMeters, i18n.language)} ·{' '}
              {formatDurationMinutes(metrics.totalDurationSeconds, i18n.language)}
            </p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              {t('places:routeEstimateHint', {
                defaultValue: 'Estimates only — traffic and trails may differ.',
              })}
              {metrics.failedLegs > 0
                ? ` · ${metrics.failedLegs} ${t('places:legsSkipped', { defaultValue: 'legs skipped' })}`
                : ''}
            </p>
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
              {metrics.legs.map((leg) => (
                <li key={`${leg.fromPlaceId}-${leg.toPlaceId}`}>
                  {placeNameById.get(leg.fromPlaceId) ?? '…'} →{' '}
                  {placeNameById.get(leg.toPlaceId) ?? '…'}:{' '}
                  {leg.ok
                    ? `${formatDistanceKm(leg.distanceMeters, i18n.language)} / ${formatDurationMinutes(leg.durationSeconds, i18n.language)}${leg.approximate ? ' ≈' : ''}`
                    : t('places:legUnavailable', { defaultValue: 'unavailable' })}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-[var(--color-muted)]">
            {t('places:routeNeedPlaces', {
              defaultValue: 'Add at least two places with coordinates to see route metrics.',
            })}
          </p>
        )}
      </div>

      {isOwner ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={proposeOptimize} disabled={busy || places.length < 2}>
            {t('places:optimizeRoute', { defaultValue: 'Optimize route' })}
          </Button>
          {proposedOrder ? (
            <>
              <Button type="button" size="sm" onClick={() => void applyOptimize()} disabled={busy}>
                {t('places:applyOrder', { defaultValue: 'Apply new order' })}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setProposedOrder(null)}>
                {t('common:cancel')}
              </Button>
            </>
          ) : null}
          <Button type="button" variant="outline" size="sm" onClick={() => void addDay()} disabled={busy}>
            {t('places:addDay', { defaultValue: 'Add day' })}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={exportItinerary}>
            {t('places:exportItinerary', { defaultValue: 'Export / share' })}
          </Button>
        </div>
      ) : (
        <div className="mt-4">
          <Button type="button" variant="outline" size="sm" onClick={exportItinerary}>
            {t('places:exportItinerary', { defaultValue: 'Export / share' })}
          </Button>
        </div>
      )}

      {proposedOrder ? (
        <p className="mt-2 text-xs text-[var(--color-muted)]">
          {t('places:optimizeApproximate', {
            defaultValue: 'Approximate optimization (nearest-neighbor + 2-opt). Review before applying.',
          })}
          <span className="mt-1 block">
            {proposedOrder.map((id) => placeNameById.get(id) ?? id).join(' → ')}
          </span>
        </p>
      ) : null}

      {days.length > 0 ? (
        <div className="mt-4 space-y-3">
          <h3 className="text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
            {t('places:itineraryDays', { defaultValue: 'Days' })}
          </h3>
          {days.map((day) => (
            <div
              key={day.id}
              className="rounded-[var(--radius-sm)] border border-[var(--color-border)] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  className="h-8 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2 text-sm"
                  value={day.title ?? ''}
                  disabled={!isOwner || busy}
                  onChange={(e) =>
                    setDays((prev) =>
                      prev.map((d) =>
                        d.id === day.id ? { ...d, title: e.target.value } : d,
                      ),
                    )
                  }
                  onBlur={() => {
                    if (isOwner) void updateItineraryDay(day.id, { title: day.title });
                  }}
                />
                {isOwner ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      void deleteItineraryDay(day.id).then(() =>
                        setDays((prev) => prev.filter((d) => d.id !== day.id)),
                      );
                    }}
                  >
                    {t('common:delete')}
                  </Button>
                ) : null}
              </div>
              <ul className="mt-2 space-y-1 text-sm text-[var(--color-body)]">
                {day.placeIds.map((pid) => (
                  <li key={pid}>{placeNameById.get(pid) ?? pid}</li>
                ))}
              </ul>
              {isOwner ? (
                <select
                  className="mt-2 h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2 text-sm"
                  defaultValue=""
                  disabled={busy}
                  onChange={(e) => {
                    const placeId = e.target.value;
                    e.target.value = '';
                    if (placeId) void assignPlaceToDay(day.id, placeId);
                  }}
                >
                  <option value="">
                    {t('places:addPlaceToDay', { defaultValue: 'Add place to this day…' })}
                  </option>
                  {places.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {error ? <p className="mt-2 text-xs text-[var(--color-danger)]">{error}</p> : null}
    </section>
  );
}
