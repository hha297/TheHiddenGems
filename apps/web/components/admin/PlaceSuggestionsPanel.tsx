'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useToast } from '@/components/ui/toast';
import type { EnrichedPlaceSuggestion } from '@/lib/admin/enrich-place-suggestions';
import { formatRelativeTime } from '@/lib/format-relative-time';
import { cn } from '@/lib/utils';

const FIELD_ORDER = [
  'name',
  'description',
  'addressLine',
  'locality',
  'region',
  'countryCode',
  'categorySlug',
  'coordinates',
  'operationalClosed',
  'openingHours',
  'website',
  'contact',
  'otherInfo',
] as const;

function fieldLabelKey(key: string): string {
  switch (key) {
    case 'name':
      return 'places:name';
    case 'description':
      return 'places:description';
    case 'addressLine':
      return 'places:address';
    case 'locality':
      return 'social:suggestionFieldLocality';
    case 'region':
      return 'social:suggestionFieldRegion';
    case 'countryCode':
      return 'social:suggestionFieldCountry';
    case 'categorySlug':
      return 'places:category';
    case 'coordinates':
      return 'social:suggestionFieldCoordinates';
    case 'operationalClosed':
      return 'places:verifyFieldClosed';
    case 'openingHours':
      return 'places:verifyFieldOpeningHours';
    case 'website':
      return 'places:verifyFieldWebsite';
    case 'contact':
      return 'places:verifyFieldContact';
    case 'otherInfo':
      return 'places:verifyFieldOther';
    default:
      return key;
  }
}

function formatValue(value: unknown, emptyLabel: string): string {
  if (value == null || value === '') return emptyLabel;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object' && value !== null && 'latitude' in value && 'longitude' in value) {
    const coords = value as { latitude?: unknown; longitude?: unknown };
    if (typeof coords.latitude === 'number' && typeof coords.longitude === 'number') {
      return `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
    }
  }
  return String(value);
}

function personName(
  person: EnrichedPlaceSuggestion['submitter'],
  fallback: string,
): string {
  if (!person) return fallback;
  return person.displayName?.trim() || (person.username ? `@${person.username}` : fallback);
}

function verificationChipClass(status: string) {
  switch (status) {
    case 'verified':
      return 'bg-[var(--color-success-soft,rgba(40,140,80,0.14))] text-[var(--color-success,#1f7a45)]';
    case 'needs_review':
      return 'bg-[var(--color-warning-soft,rgba(180,120,20,0.12))] text-[var(--color-warning,#8a5a00)]';
    default:
      return 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]';
  }
}

function verificationLabel(
  status: string,
  verified: string,
  needsReview: string,
  unverified: string,
) {
  switch (status) {
    case 'verified':
      return verified;
    case 'needs_review':
      return needsReview;
    default:
      return unverified;
  }
}

function locationLine(place: NonNullable<EnrichedPlaceSuggestion['place']>) {
  return [place.locality, place.region, place.countryCode].filter(Boolean).join(', ');
}

export function PlaceSuggestionsPanel() {
  const { t, i18n } = useTranslation(['social', 'places', 'common']);
  const { pushToast } = useToast();
  const [items, setItems] = useState<EnrichedPlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/place-suggestions?status=pending');
      if (!res.ok) throw new Error('load_failed');
      const json = (await res.json()) as { suggestions?: EnrichedPlaceSuggestion[] };
      setItems(json.suggestions ?? []);
    } catch {
      setItems([]);
      pushToast({ tone: 'error', title: t('social:moderationLoadError') });
    } finally {
      setLoading(false);
    }
  }, [pushToast, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function review(suggestionId: string, action: 'approve' | 'reject') {
    setBusyId(suggestionId);
    try {
      const res = await fetch('/api/admin/place-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ suggestionId, action }),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error ?? 'failed');
      }
      pushToast({
        tone: 'success',
        title:
          action === 'approve'
            ? t('social:suggestionApproved')
            : t('social:suggestionRejected'),
      });
      await load();
    } catch (err) {
      pushToast({
        tone: 'error',
        title:
          err instanceof Error && err.message === 'conflict'
            ? t('social:suggestionConflict')
            : t('social:suggestionReviewFailed'),
      });
    } finally {
      setBusyId(null);
    }
  }

  async function verifyPlace(item: EnrichedPlaceSuggestion) {
    if (!item.place?.id) return;
    setBusyId(item.id);
    try {
      const res = await fetch('/api/admin/place-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placeId: item.place.id, action: 'verify' }),
      });
      if (!res.ok) throw new Error('failed');
      pushToast({ tone: 'success', title: t('social:placeVerified') });
      await load();
    } catch {
      pushToast({ tone: 'error', title: t('social:placeVerifyFailed') });
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>;
  }

  if (items.length === 0) {
    return <p className="text-sm text-[var(--color-muted)]">{t('social:suggestionsEmpty')}</p>;
  }

  return (
    <ul className="space-y-4">
      {items.map((item) => {
        const place = item.place;
        const busy = busyId === item.id;
        const relative = formatRelativeTime(item.createdAt, i18n.language);
        const submitterLabel = personName(item.submitter, t('social:suggestionUnknownSubmitter'));
        const ownerLabel = personName(item.owner, t('social:moderationOwner'));
        const location = place ? locationLine(place) : '';
        const orderedKeys = [
          ...FIELD_ORDER.filter((key) => item.changeKeys.includes(key)),
          ...item.changeKeys.filter(
            (key) => !(FIELD_ORDER as readonly string[]).includes(key),
          ),
        ];
        const emptyLabel = t('social:suggestionEmptyValue');

        return (
          <li
            key={item.id}
            className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]"
          >
            <div className="flex flex-col sm:flex-row">
              <div className="relative aspect-[16/10] w-full shrink-0 bg-[var(--color-surface-soft)] sm:aspect-auto sm:w-44 sm:self-stretch">
                {place?.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={place.coverUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-28 items-center justify-center px-4 text-center text-xs text-[var(--color-muted)] sm:min-h-full">
                    {t('social:moderationNoImage')}
                  </div>
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-body)]">
                        {t('social:suggestionBadge')}
                      </span>
                      {place ? (
                        <span
                          className={cn(
                            'rounded-[var(--radius-sm)] px-2 py-0.5 text-[11px] font-semibold',
                            verificationChipClass(place.verificationStatus),
                          )}
                        >
                          {verificationLabel(
                            place.verificationStatus,
                            t('places:verificationVerified'),
                            t('places:verificationNeedsReview'),
                            t('places:verificationUnverified'),
                          )}
                        </span>
                      ) : null}
                      <span className="rounded-[var(--radius-sm)] bg-[var(--color-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-primary)]">
                        {t('social:suggestionChangeCount', {
                          count: orderedKeys.length,
                        })}
                      </span>
                    </div>

                    <h2 className="mt-2 truncate text-base font-semibold text-[var(--color-ink)]">
                      {place?.href ? (
                        <Link
                          href={place.href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 hover:text-[var(--color-primary)]"
                        >
                          <span className="truncate">{place.name}</span>
                          <ExternalLink
                            className="h-3.5 w-3.5 shrink-0 opacity-70"
                            aria-hidden
                          />
                        </Link>
                      ) : (
                        (place?.name ?? item.placeId)
                      )}
                    </h2>

                    {location ? (
                      <p className="mt-0.5 flex items-center gap-1 text-sm text-[var(--color-muted)]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
                        <span className="truncate">{location}</span>
                      </p>
                    ) : null}
                  </div>

                  {relative ? (
                    <time
                      dateTime={item.createdAt}
                      className="shrink-0 text-xs text-[var(--color-muted)]"
                    >
                      {relative}
                    </time>
                  ) : null}
                </div>

                <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-soft)]/60 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                    {t('social:suggestionDiffHeading')}
                  </p>
                  <ul className="mt-2 space-y-2">
                    {orderedKeys.map((key) => {
                      const current = formatValue(item.baseSnapshot[key], emptyLabel);
                      const proposed = formatValue(item.proposedChanges[key], emptyLabel);
                      const fieldNote =
                        item.proposedChanges.fieldNotes &&
                        typeof item.proposedChanges.fieldNotes === 'object' &&
                        item.proposedChanges.fieldNotes !== null
                          ? String(
                              (item.proposedChanges.fieldNotes as Record<string, unknown>)[
                                key === 'addressLine'
                                  ? 'address'
                                  : key === 'coordinates'
                                    ? 'location'
                                    : key === 'operationalClosed'
                                      ? 'operational'
                                      : key === 'otherInfo'
                                        ? 'other'
                                        : key
                              ] ?? '',
                            )
                          : '';
                      return (
                        <li
                          key={key}
                          className="rounded-[var(--radius-sm)] border border-[var(--color-border)]/70 bg-[var(--color-surface)] p-3"
                        >
                          <p className="text-xs font-semibold text-[var(--color-ink)]">
                            {t(fieldLabelKey(key), { defaultValue: key })}
                          </p>
                          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-muted)]">
                                {t('social:suggestionOriginal')}
                              </p>
                              <p
                                className={cn(
                                  'mt-1 text-sm whitespace-pre-wrap break-words',
                                  current === emptyLabel
                                    ? 'text-[var(--color-muted)] italic'
                                    : 'text-[var(--color-body)]',
                                )}
                              >
                                {current}
                              </p>
                            </div>
                            <ArrowRight
                              className="mt-5 hidden h-4 w-4 text-[var(--color-muted)] sm:block"
                              aria-hidden
                            />
                            <div>
                              <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-primary)]">
                                {t('social:suggestionProposed')}
                              </p>
                              <p className="mt-1 text-sm font-medium whitespace-pre-wrap break-words text-[var(--color-ink)]">
                                {proposed}
                              </p>
                            </div>
                          </div>
                          {fieldNote ? (
                            <p className="mt-2 text-xs text-[var(--color-muted)]">
                              {t('places:verifyWhatWrong')}: {fieldNote}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                  {typeof item.proposedChanges.submitterNote === 'string' &&
                  item.proposedChanges.submitterNote.trim() ? (
                    <p className="mt-3 text-sm text-[var(--color-body)]">
                      <span className="font-semibold text-[var(--color-ink)]">
                        {t('places:verifyExtraNote')}:
                      </span>{' '}
                      {item.proposedChanges.submitterNote}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-4 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <UserAvatar
                      name={submitterLabel}
                      imageUrl={item.submitter?.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                        {t('social:suggestionSubmittedBy')}
                      </p>
                      {item.submitter?.username ? (
                        <Link
                          href={`/users/${item.submitter.username}`}
                          className="truncate text-[var(--color-ink)] hover:text-[var(--color-primary)]"
                        >
                          {submitterLabel}
                        </Link>
                      ) : (
                        <p className="truncate text-[var(--color-ink)]">{submitterLabel}</p>
                      )}
                    </div>
                  </div>

                  {item.owner ? (
                    <div className="flex min-w-0 items-center gap-2">
                      <UserAvatar
                        name={ownerLabel}
                        imageUrl={item.owner.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                          {t('social:moderationOwner')}
                        </p>
                        {item.owner.username ? (
                          <Link
                            href={`/users/${item.owner.username}`}
                            className="truncate text-[var(--color-ink)] hover:text-[var(--color-primary)]"
                          >
                            {ownerLabel}
                          </Link>
                        ) : (
                          <p className="truncate text-[var(--color-ink)]">{ownerLabel}</p>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
                  <p className="text-xs text-[var(--color-muted)]">
                    {t('social:suggestionReviewHint')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => void review(item.id, 'approve')}
                    >
                      {t('social:approveSuggestion')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void review(item.id, 'reject')}
                    >
                      {t('social:rejectSuggestion')}
                    </Button>
                    {place && place.verificationStatus !== 'verified' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void verifyPlace(item)}
                      >
                        {t('social:verifyPlace')}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
