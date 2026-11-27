'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { PLACE_CATEGORIES, type PlaceCategorySlug } from '@hiddengems/categories';
import { createPlaceSchema } from '@hiddengems/schemas';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { createClient } from '@/lib/supabase/client';
import { clearQuickAddDraft, readQuickAddDraft, type QuickAddSessionDraft } from '@/lib/places';

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

function CreatePlaceForm() {
  const { t } = useTranslation(['places', 'forms', 'categories', 'auth', 'common']);
  const router = useRouter();
  const searchParams = useSearchParams();
  const preferDraft = searchParams.get('mode') === 'draft';

  const [draft, setDraft] = useState<QuickAddSessionDraft | null>(null);
  const [name, setName] = useState('');
  const [categorySlug, setCategorySlug] = useState<PlaceCategorySlug | ''>('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);

  useEffect(() => {
    const stored = readQuickAddDraft();
    if (stored) {
      setDraft(stored);
      setName(stored.name);
      setCategorySlug((stored.categorySlug as PlaceCategorySlug) || '');
      setDescription(stored.description);
    }
  }, []);

  async function onSubmit(event: FormEvent, asDraft: boolean) {
    event.preventDefault();
    setError(null);

    if (!draft) {
      setError(t('forms:required'));
      return;
    }

    const parsed = createPlaceSchema.safeParse({
      name,
      description: description || undefined,
      coordinates: draft.coordinates,
      addressLine: draft.addressLine || undefined,
      locality: draft.locality || undefined,
      region: draft.region || undefined,
      countryCode: draft.countryCode || undefined,
    });

    if (!parsed.success || !categorySlug) {
      setError(t('forms:selectCategory'));
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setNeedsAuth(true);
        setSaving(false);
        return;
      }

      const baseSlug = slugify(parsed.data.name) || 'place';
      const slug = `${baseSlug}-${Date.now().toString(36)}`;
      const { longitude, latitude } = parsed.data.coordinates;

      const { data: category } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', categorySlug)
        .maybeSingle();

      const { data: place, error: insertError } = await supabase
        .from('places')
        .insert({
          slug,
          name: parsed.data.name,
          description: parsed.data.description ?? null,
          location: `SRID=4326;POINT(${longitude} ${latitude})`,
          address_line: parsed.data.addressLine ?? null,
          locality: parsed.data.locality ?? null,
          region: parsed.data.region ?? null,
          country_code: parsed.data.countryCode ?? null,
          status: asDraft || preferDraft ? 'draft' : 'published',
          moderation_status: 'pending',
          created_by: user.id,
        })
        .select('id, slug')
        .single();

      if (insertError || !place) {
        setError(insertError?.message ?? t('forms:required'));
        setSaving(false);
        return;
      }

      if (category?.id) {
        await supabase.from('place_categories').insert({
          place_id: place.id,
          category_id: category.id,
        });
      }

      clearQuickAddDraft();
      router.push(`/places/${place.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('forms:required'));
      setSaving(false);
    }
  }

  return (
    <main className="min-h-[100dvh] bg-[var(--color-canvas)]">
      <div className="mx-auto max-w-2xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--color-ink)]">{t('places:quickAddTitle')}</h1>
            <p className="mt-1 text-sm text-[var(--color-muted)]">{t('places:quickAddSubtitle')}</p>
          </div>
          <Link href="/" className="text-sm font-semibold text-[var(--color-primary)]">
            {t('common:map')}
          </Link>
        </div>

        {!draft ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <p className="text-sm text-[var(--color-body)]">{t('places:unnamedArea')}</p>
            <Link href="/" className="mt-4 inline-flex text-sm font-semibold text-[var(--color-primary)]">
              {t('common:continue')}
            </Link>
          </div>
        ) : (
          <form
            className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-low)]"
            onSubmit={(event) => void onSubmit(event, false)}
          >
            <div className="rounded-[var(--radius-md)] bg-[var(--color-surface-soft)] p-3 text-sm">
              <p className="font-semibold">{t('places:selectedLocation')}</p>
              <p className="mt-1 text-[var(--color-body)]">
                {draft.featureName || draft.addressLine || t('places:unnamedArea')}
              </p>
              <p className="mt-2 font-mono text-xs text-[var(--color-muted)]">
                {draft.coordinates.latitude.toFixed(5)}, {draft.coordinates.longitude.toFixed(5)}
              </p>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">{t('places:name')}</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none"
                required
              />
            </label>

            <div>
              <span className="mb-1.5 block text-sm font-semibold">{t('places:category')}</span>
              <Select
                value={categorySlug}
                onValueChange={(value) => setCategorySlug(value as PlaceCategorySlug)}
                placeholder={t('forms:selectCategory')}
                aria-label={t('places:category')}
                options={PLACE_CATEGORIES.map((category) => ({
                  value: category.slug,
                  label: t(`categories:${category.labelKey}`),
                }))}
              />
            </div>

            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">{t('places:description')}</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={5}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-2 text-sm focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none"
              />
            </label>

            {needsAuth ? (
              <p className="rounded-[var(--radius-sm)] bg-[var(--color-accent-soft)] px-3 py-2 text-sm text-[var(--color-primary)]">
                {t('places:signInToContribute')}
              </p>
            ) : null}
            {error ? <p className="text-sm text-[var(--color-danger)]">{error}</p> : null}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit" disabled={saving} className="flex-1">
                {t('places:publish')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                className="flex-1"
                onClick={(event) => void onSubmit(event, true)}
              >
                {t('places:saveDraft')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

export default function NewPlacePage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-[var(--color-muted)]">…</div>}>
      <CreatePlaceForm />
    </Suspense>
  );
}
