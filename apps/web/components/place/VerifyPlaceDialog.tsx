'use client';

import { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, PencilLine, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getPlaceTypeBySlug } from '@hiddengems/categories';
import { Button } from '@/components/ui/button';
import { VerifyLocationPicker } from '@/components/place/VerifyLocationPicker';
import { getPlaceTypeIcon } from '@/lib/category-icons';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import type { FieldVerificationPublic } from '@/lib/place-field-verification';
import type { PlaceSuggestionPatch } from '@/lib/place-suggestions';
import type { PlaceFieldVerificationStatus } from '@/lib/place-verification-policy';
import {
  verificationProfileForPlace,
  type VerificationFieldKey,
  type VerificationProfileField,
} from '@/lib/verification-profiles';
import {
  fieldDataAvailability,
  splitProfileFields,
  VERIFY_ADD_ACTION_I18N,
  VERIFY_CORRECT_ACTION_I18N,
  VERIFY_QUESTION_I18N,
  VERIFY_SUGGEST_ACTION_I18N,
  VERIFY_UI_STATUS_I18N,
  verifyUiStatus,
  type VerifyUiStatus,
} from '@/lib/verify-field-presentation';
import { cn } from '@/lib/utils';

export type VerifyPlaceSnapshot = {
  name: string;
  description: string | null;
  addressLine: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  coordinates: { latitude: number; longitude: number } | null;
  categorySlug?: string | null;
  placeType?: string | null;
  verificationStatus?: string | null;
};

type FieldStance = 'skip' | 'correct' | 'suggest';

type IssueDraft = {
  problem: string;
  suggested: string;
};

type Step = 'main' | 'successConfirm' | 'successReport' | 'successMixed';

type VerifyPlaceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeId: string;
  place: VerifyPlaceSnapshot;
  isOwner?: boolean;
  mapboxToken?: string | null;
  onConfirmed?: () => void;
  onReported?: () => void;
};

function emptyDrafts(fields: readonly VerificationProfileField[]): Record<string, IssueDraft> {
  const out: Record<string, IssueDraft> = {};
  for (const field of fields) {
    out[field.key] = { problem: '', suggested: '' };
  }
  return out;
}

function emptyStances(fields: readonly VerificationProfileField[]): Record<string, FieldStance> {
  const out: Record<string, FieldStance> = {};
  for (const field of fields) {
    out[field.key] = 'skip';
  }
  return out;
}

function issueNeedsDetails(key: VerificationFieldKey): boolean {
  return key !== 'existence' && key !== 'operational' && key !== 'accessible';
}

function StatusPill({ status }: { status: VerifyUiStatus }) {
  const { t } = useTranslation(['places']);
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide',
        status === 'community_verified' &&
          'bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
        status === 'needs_review' && 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
        status === 'not_verified' && 'bg-[var(--color-surface-soft)] text-[var(--color-muted)]',
        status === 'not_provided' && 'bg-[var(--color-surface-soft)] text-[var(--color-muted)]',
      )}
    >
      {t(`places:${VERIFY_UI_STATUS_I18N[status]}`)}
    </span>
  );
}

export function VerifyPlaceDialog({
  open,
  onOpenChange,
  placeId,
  place,
  isOwner = false,
  mapboxToken = null,
  onConfirmed,
  onReported,
}: VerifyPlaceDialogProps) {
  const { t, i18n } = useTranslation(['places', 'placeTypes', 'categories', 'common']);
  const profile = useMemo(
    () =>
      verificationProfileForPlace({
        placeType: place.placeType,
        categorySlug: place.categorySlug,
      }),
    [place.placeType, place.categorySlug],
  );

  const [step, setStep] = useState<Step>('main');
  const [stances, setStances] = useState(() => emptyStances(profile.fields));
  const [drafts, setDrafts] = useState(() => emptyDrafts(profile.fields));
  const [expandedKey, setExpandedKey] = useState<VerificationFieldKey | null>(null);
  const [globalNote, setGlobalNote] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldStatusByKey, setFieldStatusByKey] = useState<
    Partial<Record<VerificationFieldKey, PlaceFieldVerificationStatus>>
  >({});

  useEffect(() => {
    if (!open) return;
    setStep('main');
    setStances(emptyStances(profile.fields));
    setDrafts(emptyDrafts(profile.fields));
    setExpandedKey(null);
    setGlobalNote('');
    setPending(false);
    setError(null);
  }, [open, placeId, profile]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/places/${placeId}/confirmations`);
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          verification?: { fields?: FieldVerificationPublic[] };
        };
        const nextStatus: Partial<Record<VerificationFieldKey, PlaceFieldVerificationStatus>> = {};
        for (const field of json.verification?.fields ?? []) {
          nextStatus[field.fieldKey] = field.status;
        }
        if (!cancelled) {
          setFieldStatusByKey(nextStatus);
        }
      } catch {
        /* keep empty statuses */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, placeId]);

  const placeTypeDef = getPlaceTypeBySlug(place.placeType ?? null);
  const TypeIcon = placeTypeDef ? getPlaceTypeIcon(placeTypeDef.icon) : null;
  const badgeLabel = placeTypeDef
    ? t(`placeTypes:${placeTypeDef.labelKey}`)
    : t(`places:${profile.badgeKey}`);

  const locationLine = useMemo(
    () =>
      formatPlaceLocationLine(
        {
          addressLine: place.addressLine,
          locality: place.locality,
          region: place.region,
          countryCode: place.countryCode,
        },
        i18n.language,
      ),
    [place, i18n.language],
  );

  const { confirmable, missing } = useMemo(
    () => splitProfileFields(profile.fields, place),
    [profile.fields, place],
  );

  const confirmedKeys = profile.fields
    .map((f) => f.key)
    .filter((key) => stances[key] === 'correct');
  const suggestKeys = profile.fields
    .map((f) => f.key)
    .filter((key) => stances[key] === 'suggest');
  const progressTotal = confirmable.length + missing.length;
  const progressReviewed = [...confirmable, ...missing].filter(
    (f) => stances[f.key] === 'correct' || stances[f.key] === 'suggest',
  ).length;
  const progressRatio = progressTotal > 0 ? progressReviewed / progressTotal : 0;

  function getDraft(key: string): IssueDraft {
    return drafts[key] ?? { problem: '', suggested: '' };
  }

  function updateDraft(key: string, patch: Partial<IssueDraft>) {
    setDrafts((prev) => {
      const current = prev[key] ?? { problem: '', suggested: '' };
      return { ...prev, [key]: { ...current, ...patch } };
    });
  }

  function setStance(key: VerificationFieldKey, next: FieldStance) {
    setError(null);
    setStances((prev) => ({ ...prev, [key]: next }));
    if (next === 'suggest') {
      setExpandedKey(key);
    } else if (expandedKey === key) {
      setExpandedKey(null);
    }
    if (next !== 'suggest') {
      updateDraft(key, { problem: '', suggested: '' });
    }
  }

  function currentValueFor(field: VerificationFieldKey): string {
    switch (field) {
      case 'name':
        return place.name;
      case 'address':
        return locationLine || t('places:verifyNoValue');
      case 'location':
        // Prefer human-readable place address over raw coordinates.
        return locationLine || t('places:verifyLocationPinned');
      case 'description':
        return place.description?.trim() || t('places:verifyNoValue');
      default:
        return t('places:verifyNoValueStored');
    }
  }

  function questionFor(field: VerificationProfileField): string {
    const key = VERIFY_QUESTION_I18N[field.key];
    return key ? t(`places:${key}`) : t(`places:${field.claimKey}`);
  }

  function correctLabel(field: VerificationProfileField): string {
    const key = VERIFY_CORRECT_ACTION_I18N[field.key];
    return key ? t(`places:${key}`) : t('places:verifyActionCorrect');
  }

  function suggestLabel(field: VerificationProfileField): string {
    const key = VERIFY_SUGGEST_ACTION_I18N[field.key];
    return key ? t(`places:${key}`) : t('places:verifyActionSuggest');
  }

  function addLabel(field: VerificationProfileField): string {
    const key = VERIFY_ADD_ACTION_I18N[field.key];
    return key ? t(`places:${key}`) : t('places:verifyActionSuggest');
  }

  function isSuggestReady(key: VerificationFieldKey): boolean {
    if (!issueNeedsDetails(key)) return true;
    const draft = getDraft(key);
    return Boolean(draft.problem.trim() || draft.suggested.trim());
  }

  function buildPatchFromKeys(keys: VerificationFieldKey[]): PlaceSuggestionPatch | null {
    const selected = profile.fields.filter((f) => keys.includes(f.key));
    if (selected.length === 0) return null;

    const changes: PlaceSuggestionPatch = {};
    const fieldNotes: Record<string, string> = {};

    for (const field of selected) {
      const draft = getDraft(field.key);
      const problem = draft.problem.trim();
      const suggested = draft.suggested.trim();
      if (problem) fieldNotes[field.key] = problem;

      if (field.key === 'name' && suggested) changes.name = suggested;
      if (field.key === 'address' && suggested) changes.addressLine = suggested;
      if (field.key === 'description' && suggested) changes.description = suggested;
      if (field.key === 'location' && suggested) {
        const parts = suggested.split(',').map((p) => p.trim());
        const lat = Number(parts[0]);
        const lng = Number(parts[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          changes.coordinates = { latitude: lat, longitude: lng };
        }
      }
      if (field.key === 'opening_hours') {
        changes.openingHours = suggested || problem || 'incorrect';
      }
      if (field.key === 'website') {
        changes.website = suggested || problem || 'incorrect';
      }
      if (field.key === 'contact') {
        changes.contact = suggested || problem || 'incorrect';
      }
      if (
        field.key === 'existence' ||
        field.key === 'operational' ||
        field.key === 'accessible'
      ) {
        changes.operationalClosed = true;
      }
      if (
        field.key === 'access_point' ||
        field.key === 'access_info' ||
        field.key === 'trail_route' ||
        field.key === 'trail_condition' ||
        field.key === 'photos'
      ) {
        changes.otherInfo = [
          changes.otherInfo,
          `${field.key}: ${suggested || problem || 'incorrect'}`,
        ]
          .filter(Boolean)
          .join('\n');
      }
    }

    if (Object.keys(fieldNotes).length) changes.fieldNotes = fieldNotes;
    if (globalNote.trim()) changes.submitterNote = globalNote.trim();

    const meaningful = Object.keys(changes).filter(
      (k) => k !== 'fieldNotes' && k !== 'submitterNote',
    );
    if (meaningful.length === 0 && Object.keys(fieldNotes).length > 0) {
      changes.otherInfo = Object.entries(fieldNotes)
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n');
    }
    return Object.keys(changes).length ? changes : null;
  }

  async function submitAll() {
    if (isOwner) {
      setError(t('places:verificationOwnerBlocked'));
      return;
    }
    if (confirmedKeys.length === 0 && suggestKeys.length === 0) {
      setError(t('places:verifyNothingSelected'));
      return;
    }

    for (const key of suggestKeys) {
      if (!isSuggestReady(key)) {
        const field = profile.fields.find((f) => f.key === key);
        setError(
          t('places:verifyFieldDetailError', {
            field: field ? questionFor(field) : key,
          }),
        );
        setExpandedKey(key);
        return;
      }
    }

    setPending(true);
    setError(null);
    let confirmOk = false;
    let suggestOk = false;

    try {
      if (confirmedKeys.length > 0) {
        const errors: string[] = [];
        for (const key of confirmedKeys) {
          const res = await fetch(`/api/places/${placeId}/confirmations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fieldKey: key, stance: 'confirm' }),
          });
          if (!res.ok) {
            const json = (await res.json().catch(() => ({}))) as { error?: string };
            if (json.error === 'owner_cannot_confirm') {
              setError(t('places:verificationOwnerBlocked'));
              return;
            }
            errors.push(key);
          }
        }
        if (errors.length === confirmedKeys.length) {
          throw new Error('confirm_failed');
        }
        confirmOk = true;
        onConfirmed?.();
      }

      if (suggestKeys.length > 0) {
        const changes = buildPatchFromKeys(suggestKeys);
        if (!changes) {
          setError(t('places:verifySelectFieldError'));
          return;
        }
        const res = await fetch('/api/places/suggestions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ placeId, changes }),
        });
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 409) {
          setError(t('places:suggestEditPendingExists'));
          return;
        }
        if (res.status === 400 && json.error === 'owner_cannot_suggest') {
          setError(t('places:suggestEditOwnerBlocked'));
          return;
        }
        if (!res.ok) throw new Error(json.error ?? 'suggest_failed');
        suggestOk = true;
        onReported?.();
      }

      if (confirmOk && suggestOk) setStep('successMixed');
      else if (suggestOk) setStep('successReport');
      else setStep('successConfirm');
    } catch {
      setError(
        confirmOk
          ? t('places:suggestEditFailed')
          : t('places:verificationConfirmFailed'),
      );
    } finally {
      setPending(false);
    }
  }

  function submitLabel(): string {
    if (pending) return t('common:loading');
    if (suggestKeys.length > 0 && confirmedKeys.length > 0) {
      return t('places:verifySubmitMixed');
    }
    if (suggestKeys.length === 1) return t('places:verifySubmitOneSuggestion');
    if (suggestKeys.length > 1) {
      return t('places:verifySubmitSuggestions', { count: suggestKeys.length });
    }
    return t('places:verifySubmitVerification');
  }

  function renderCorrectionForm(field: VerificationProfileField) {
    const draft = getDraft(field.key);
    const availability = fieldDataAvailability(field.key, place);

    return (
      <div className="mt-3 space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
        {availability === 'provided' ? (
          <div>
            <p className="text-[11px] font-medium tracking-wide text-[var(--color-muted)] uppercase">
              {t('places:verifyCurrentValue')}
            </p>
            <p className="mt-1 text-sm whitespace-pre-wrap break-words text-[var(--color-ink)]">
              {currentValueFor(field.key)}
            </p>
          </div>
        ) : null}

        <p className="text-xs text-[var(--color-muted)]">{t('places:verifySuggestionReviewHint')}</p>

        {issueNeedsDetails(field.key) ? (
          <>
            <label className="block text-sm font-medium text-[var(--color-ink)]">
              {t('places:verifyWhatWrong')}
              <textarea
                value={draft.problem}
                onChange={(e) => updateDraft(field.key, { problem: e.target.value })}
                rows={2}
                className="mt-1.5 w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
              />
            </label>

            {field.key === 'location' ? (
              <div>
                <p className="mb-1.5 text-sm font-medium text-[var(--color-ink)]">
                  {t('places:verifySuggestedValue')}
                </p>
                <VerifyLocationPicker
                  accessToken={mapboxToken}
                  latitude={
                    draft.suggested
                      ? Number(draft.suggested.split(',')[0])
                      : (place.coordinates?.latitude ?? null)
                  }
                  longitude={
                    draft.suggested
                      ? Number(draft.suggested.split(',')[1])
                      : (place.coordinates?.longitude ?? null)
                  }
                  onChange={({ latitude, longitude }) =>
                    updateDraft(field.key, {
                      suggested: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
                    })
                  }
                />
              </div>
            ) : field.key === 'description' ? (
              <label className="block text-sm font-medium text-[var(--color-ink)]">
                {t('places:verifySuggestedValue')}
                <textarea
                  value={draft.suggested}
                  onChange={(e) => updateDraft(field.key, { suggested: e.target.value })}
                  rows={3}
                  className="mt-1.5 w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
                />
              </label>
            ) : (
              <label className="block text-sm font-medium text-[var(--color-ink)]">
                {t('places:verifySuggestedValue')}
                <input
                  value={draft.suggested}
                  onChange={(e) => updateDraft(field.key, { suggested: e.target.value })}
                  className="mt-1.5 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
                />
              </label>
            )}
          </>
        ) : (
          <p className="text-sm text-[var(--color-muted)]">{t('places:verifyClosedHint')}</p>
        )}
      </div>
    );
  }

  function renderConfirmableField(field: VerificationProfileField) {
    const stance = stances[field.key] ?? 'skip';
    const availability = fieldDataAvailability(field.key, place);
    const uiStatus = verifyUiStatus({
      availability,
      verificationStatus: fieldStatusByKey[field.key] ?? null,
    });
    const expanded = expandedKey === field.key && stance === 'suggest';

    return (
      <li
        key={field.key}
        className={cn(
          'rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-3',
          stance === 'correct' && 'border-[var(--color-primary)]/50 bg-[var(--color-primary-soft)]/20',
          stance === 'suggest' && 'border-[var(--color-border-strong)] bg-[var(--color-surface-soft)]/40',
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--color-ink)]">{questionFor(field)}</p>
            {availability === 'provided' ? (
              <p className="mt-1 text-sm text-[var(--color-body)]">{currentValueFor(field.key)}</p>
            ) : availability === 'claim_only' ? (
              <p className="mt-1 text-xs text-[var(--color-muted)]">
                {t('places:verifyClaimOnlyHint')}
              </p>
            ) : null}
          </div>
          <StatusPill status={uiStatus} />
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={stance === 'correct'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs font-semibold transition',
              stance === 'correct'
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:border-[var(--color-border-strong)]',
            )}
            onClick={() => setStance(field.key, stance === 'correct' ? 'skip' : 'correct')}
          >
            <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
            {correctLabel(field)}
          </button>
          <button
            type="button"
            aria-pressed={stance === 'suggest'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs font-semibold transition',
              stance === 'suggest'
                ? 'border-[var(--color-border-strong)] bg-[var(--color-surface-soft)] text-[var(--color-ink)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)]',
            )}
            onClick={() => setStance(field.key, stance === 'suggest' ? 'skip' : 'suggest')}
          >
            <PencilLine className="size-3.5" aria-hidden />
            {suggestLabel(field)}
          </button>
          {stance !== 'skip' ? (
            <button
              type="button"
              className="px-1 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              onClick={() => setStance(field.key, 'skip')}
            >
              {t('places:verifyActionSkip')}
            </button>
          ) : null}
        </div>

        {expanded ? renderCorrectionForm(field) : null}
      </li>
    );
  }

  function renderMissingField(field: VerificationProfileField) {
    const stance = stances[field.key] ?? 'skip';
    const expanded = expandedKey === field.key && stance === 'suggest';

    return (
      <li
        key={`missing-${field.key}`}
        className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] px-3 py-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--color-ink)]">{questionFor(field)}</p>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              {t('places:verifyMissingFieldHint')}
            </p>
          </div>
          <StatusPill status="not_provided" />
        </div>
        <div className="mt-3">
          <button
            type="button"
            aria-pressed={stance === 'suggest'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs font-semibold transition',
              stance === 'suggest'
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)]',
            )}
            onClick={() => setStance(field.key, stance === 'suggest' ? 'skip' : 'suggest')}
          >
            <PencilLine className="size-3.5" aria-hidden />
            {addLabel(field)}
          </button>
        </div>
        {expanded ? renderCorrectionForm(field) : null}
      </li>
    );
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[81] w-[min(100%-1.5rem,34rem)] max-h-[min(92dvh,46rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'p-4 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
          )}
        >
          {step === 'main' ? (
            <>
              <div className="mb-1 flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Dialog.Title className="truncate text-base leading-none font-semibold text-[var(--color-ink)]">
                    {t('places:verifyPlaceTitle')}
                  </Dialog.Title>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-[11px] leading-none font-semibold text-[var(--color-primary)]">
                    {TypeIcon ? <TypeIcon className="size-3" aria-hidden /> : null}
                    {badgeLabel}
                  </span>
                </div>
                <Dialog.Close asChild>
                  <Button variant="ghost" size="icon" aria-label={t('common:close')} className="h-9 w-9 shrink-0">
                    <X className="h-4 w-4" />
                  </Button>
                </Dialog.Close>
              </div>

              <Dialog.Description className="mt-2 text-sm text-[var(--color-body)]">
                {t('places:verifyUnifiedDescription')}
              </Dialog.Description>
            </>
          ) : null}

          {step === 'main' ? (
            <div className="mt-5 space-y-6">
              <section className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                    {t('places:verifySectionConfirm')}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                    {t('places:verifySectionConfirmHint')}
                  </p>
                </div>
                <ul className="space-y-2.5">{confirmable.map(renderConfirmableField)}</ul>
              </section>

              {missing.length > 0 ? (
                <section className="space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                      {t('places:verifySectionMissing')}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                      {t('places:verifySectionMissingHint')}
                    </p>
                  </div>
                  <ul className="space-y-2.5">{missing.map(renderMissingField)}</ul>
                </section>
              ) : null}

              {(confirmedKeys.length > 0 || suggestKeys.length > 0) && (
                <label className="block text-sm font-medium text-[var(--color-ink)]">
                  {t('places:verifyExtraNote')}
                  <textarea
                    value={globalNote}
                    onChange={(e) => setGlobalNote(e.target.value)}
                    rows={2}
                    className="mt-1.5 w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-sm outline-none focus:border-[var(--color-border-strong)]"
                  />
                </label>
              )}

              <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[var(--color-ink)]">
                      {t('places:verifyProgressReviewed', {
                        reviewed: progressReviewed,
                        total: progressTotal,
                      })}
                    </p>
                    <div
                      className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-soft)]"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={progressTotal}
                      aria-valuenow={progressReviewed}
                    >
                      <div
                        className="h-full rounded-full bg-[var(--color-primary)] transition-[width] duration-200"
                        style={{ width: `${Math.round(progressRatio * 100)}%` }}
                      />
                    </div>
                  </div>
                  <p className="shrink-0 text-[11px] text-[var(--color-muted)]">
                    {t('places:verifyProgressSkipHint')}
                  </p>
                </div>

                {isOwner ? (
                  <p className="text-xs text-[var(--color-muted)]">
                    {t('places:verificationOwnerHint')}
                  </p>
                ) : null}

                {error ? <p className="text-sm text-[var(--color-danger)]">{error}</p> : null}

                <Button
                  type="button"
                  className="w-full"
                  disabled={
                    pending ||
                    isOwner ||
                    (confirmedKeys.length === 0 && suggestKeys.length === 0)
                  }
                  onClick={() => void submitAll()}
                >
                  {submitLabel()}
                </Button>
              </div>
            </div>
          ) : null}

          {step.startsWith('success') ? (
            <div className="relative flex flex-col items-center px-2 py-8 text-center sm:py-10">
              <Dialog.Close asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('common:close')}
                  className="absolute top-0 right-0 h-9 w-9"
                >
                  <X className="h-4 w-4" />
                </Button>
              </Dialog.Close>

              <div
                className="flex size-16 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                aria-hidden
              >
                <Check className="size-8" strokeWidth={2.75} />
              </div>

              <Dialog.Title className="mt-5 text-xl font-semibold tracking-tight text-[var(--color-ink)]">
                {t('places:verifySuccessTitle')}
              </Dialog.Title>
              <Dialog.Description className="mt-2 max-w-[22rem] text-sm leading-relaxed text-[var(--color-muted)]">
                {step === 'successConfirm'
                  ? t('places:verifyConfirmSuccessBody')
                  : step === 'successReport'
                    ? t('places:verifyReportSuccessBody')
                    : t('places:verifyMixedSuccessBody')}
              </Dialog.Description>

              <Button
                type="button"
                className="mt-7 min-w-32"
                onClick={() => onOpenChange(false)}
              >
                {t('common:done')}
              </Button>
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
