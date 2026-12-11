import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  BadgeCheck,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  MoreHorizontal,
  Pencil,
  Share2,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import { DEFAULT_CATEGORY_COLOR, getCategoryBySlug } from '@hiddengems/categories';
import type { PlaceSummary } from '@hiddengems/types';
import { getCategoryLucideIcon } from '@/components/maps/CategoryMapPin';
import { CategoryVisual } from '@/components/place/CategoryVisual';
import { useConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/ToastProvider';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { rewritePublicUrlForNative } from '@/lib/env';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import {
  deleteOwnedPlace,
  fetchPlaceDetailBySlug,
  submitPlaceReport,
  togglePlaceLike,
  toggleSavedPlace,
  type PlaceDetailData,
} from '@/lib/place-detail';
import { getMobileSupabaseClient } from '@/lib/supabase';
import { theme } from '@/constants/theme';

/** Hermes on Android often lacks Intl.RelativeTimeFormat — keep a tiny fallback. */
function formatRelativeTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return null;
  const diffMs = then - Date.now();
  const past = diffMs <= 0;
  const absSec = Math.round(Math.abs(diffMs) / 1000);

  const pick = (value: number, unit: string) => {
    const label = `${value} ${unit}${value === 1 ? '' : 's'}`;
    return past ? `${label} ago` : `in ${label}`;
  };

  if (absSec < 60) return pick(Math.max(absSec, 1), 'second');
  const mins = Math.round(absSec / 60);
  if (mins < 60) return pick(mins, 'minute');
  const hours = Math.round(mins / 60);
  if (hours < 48) return pick(hours, 'hour');
  const days = Math.round(hours / 24);
  if (days < 45) return pick(days, 'day');
  const months = Math.round(days / 30);
  if (months < 18) return pick(months, 'month');
  return pick(Math.max(Math.round(days / 365), 1), 'year');
}

export function PlacePreviewSheet({
  place,
  onClose,
  onDeleted,
}: {
  place: PlaceSummary;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const { t, i18n } = useTranslation(['places', 'common', 'categories', 'social', 'auth']);
  const { colors } = useAppChrome();
  const { isAuthenticated } = useAuth();
  const { confirm } = useConfirmDialog();
  const { showToast } = useToast();
  const [detail, setDetail] = useState<PlaceDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState<Set<string>>(() => new Set());
  const [photoUrls, setPhotoUrls] = useState<string[]>(() =>
    place.coverMediaUrl ? [place.coverMediaUrl] : [],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setDetail(null);
    setPhotoIndex(0);
    setBrokenUrls(new Set());
    setPhotoUrls(place.coverMediaUrl ? [place.coverMediaUrl] : []);
    setMenuOpen(false);

    void fetchPlaceDetailBySlug(place.slug)
      .then((next) => {
        if (cancelled) return;
        setDetail(next);
        const fromDetail = (next?.media ?? [])
          .map((item) => rewritePublicUrlForNative(item.url))
          .filter((url): url is string => Boolean(url));
        if (fromDetail.length > 0) setPhotoUrls(fromDetail);
        else if (next?.coverMediaUrl) {
          const url = rewritePublicUrlForNative(next.coverMediaUrl);
          if (url) setPhotoUrls([url]);
        }
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    void (async () => {
      const supabase = getMobileSupabaseClient();
      const { data, error } = await supabase
        .from('media')
        .select('url, sort_order')
        .eq('owner_type', 'place')
        .eq('owner_id', place.id)
        .eq('kind', 'image')
        .order('sort_order', { ascending: true });
      if (cancelled) return;
      if (error) {
        console.warn('place preview media failed', place.id, error.message);
        return;
      }
      const urls = (data ?? [])
        .map((row) => rewritePublicUrlForNative(typeof row.url === 'string' ? row.url : null))
        .filter((url): url is string => Boolean(url));
      if (urls.length > 0) setPhotoUrls(urls);
    })();

    return () => {
      cancelled = true;
    };
  }, [place.id, place.slug, place.coverMediaUrl]);

  const location = formatPlaceLocationLine(
    {
      addressLine: detail?.addressLine ?? place.addressLine,
      locality: detail?.locality ?? place.locality,
      region: detail?.region ?? place.region,
      countryCode: detail?.countryCode ?? place.countryCode,
    },
    i18n.language,
  );
  const categorySlug = detail?.primaryCategorySlug ?? place.primaryCategorySlug;
  const category = categorySlug ? getCategoryBySlug(categorySlug) : undefined;
  const categoryColor = category?.color ?? DEFAULT_CATEGORY_COLOR;
  const categoryLabel = category
    ? t(`categories:${category.labelKey}`, { defaultValue: category.slug })
    : null;
  const CategoryIcon = getCategoryLucideIcon(categorySlug);

  const mediaUrls = photoUrls.filter((url) => !brokenUrls.has(url));
  const safeIndex = mediaUrls.length === 0 ? 0 : Math.min(photoIndex, mediaUrls.length - 1);
  const coverUrl = mediaUrls[safeIndex] ?? null;
  const multiPhoto = mediaUrls.length > 1;

  const goPrev = () => {
    if (!multiPhoto) return;
    setPhotoIndex((i) => (i - 1 + mediaUrls.length) % mediaUrls.length);
  };
  const goNext = () => {
    if (!multiPhoto) return;
    setPhotoIndex((i) => (i + 1) % mediaUrls.length);
  };

  const description = detail?.description?.trim() || null;
  const verified =
    (detail?.verificationStatus ?? place.verificationStatus) === 'verified';
  const isOwner = Boolean(detail?.isOwner);
  const author = detail?.createdBy ?? null;
  const authorName =
    author?.displayName?.trim() ||
    author?.username?.trim() ||
    null;
  const addedAgo = formatRelativeTime(detail?.createdAt ?? null);
  const likeCount = detail?.likeCount ?? 0;
  const likedByMe = Boolean(detail?.likedByMe);
  const savedByMe = Boolean(detail?.savedByMe);

  const requireAuth = () => {
    confirm({
      title: t('auth:signInToContinueTitle'),
      body: t('auth:signInToContinueBody'),
      confirmLabel: t('common:signIn'),
      cancelLabel: t('auth:keepExploring'),
      onConfirm: () => {
        onClose();
        router.push('/(auth)/sign-in');
      },
    });
  };

  const onToggleLike = async () => {
    if (!isAuthenticated) return requireAuth();
    if (busy) return;
    setBusy(true);
    const previousLiked = likedByMe;
    const previousCount = likeCount;
    setDetail((current) =>
      current
        ? {
            ...current,
            likedByMe: !previousLiked,
            likeCount: Math.max(0, previousCount + (previousLiked ? -1 : 1)),
          }
        : current,
    );
    try {
      const liked = await togglePlaceLike(place.id, previousLiked);
      setDetail((current) =>
        current
          ? {
              ...current,
              likedByMe: liked,
              likeCount: Math.max(0, previousCount + (liked ? 1 : -1)),
            }
          : current,
      );
    } catch {
      setDetail((current) =>
        current
          ? { ...current, likedByMe: previousLiked, likeCount: previousCount }
          : current,
      );
      showToast(t('places:actionFailed'), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const onToggleSave = async () => {
    if (!isAuthenticated) return requireAuth();
    if (busy) return;
    setBusy(true);
    const previous = savedByMe;
    setDetail((current) =>
      current ? { ...current, savedByMe: !previous } : current,
    );
    try {
      const saved = await toggleSavedPlace(place.id, previous);
      setDetail((current) =>
        current ? { ...current, savedByMe: saved } : current,
      );
    } catch {
      setDetail((current) =>
        current ? { ...current, savedByMe: previous } : current,
      );
      showToast(t('places:actionFailed'), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const onShare = () => {
    void Share.share({
      message: `${place.name}\nhttps://thehiddengems.net/places/${place.slug}`,
    });
  };

  const onReport = () => {
    if (!isAuthenticated) return requireAuth();
    confirm({
      title: t('places:reportPlace'),
      body: t('places:reportPlaceConfirm'),
      confirmLabel: t('places:reportPlace'),
      cancelLabel: t('common:cancel'),
      destructive: true,
      onConfirm: async () => {
        try {
          await submitPlaceReport(place.id);
          showToast(t('places:reportSubmitted'), 'success');
        } catch (error) {
          if (error instanceof Error && error.message === 'report_duplicate') {
            showToast(t('places:reportAlreadySubmitted'), 'danger');
            return;
          }
          showToast(t('places:actionFailed'), 'danger');
        }
      },
    });
  };

  const onDelete = () => {
    confirm({
      title: t('places:deletePlace'),
      body: t('places:deletePlaceConfirm'),
      confirmLabel: t('places:deletePlace'),
      cancelLabel: t('common:cancel'),
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteOwnedPlace(place.id);
          showToast(t('places:placeDeleted'), 'success');
          onDeleted?.();
        } catch {
          showToast(t('places:actionFailed'), 'danger');
        }
      },
    });
  };

  const pillStyle = [styles.pill, { backgroundColor: colors.surface }];
  const coverHeight = 200;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.cover,
          {
            height: coverHeight,
            backgroundColor: coverUrl ? colors.surfaceSoft : undefined,
          },
        ]}
      >
        {coverUrl ? (
          <Image
            source={{ uri: coverUrl }}
            style={[styles.coverImage, { height: coverHeight }]}
            resizeMode="cover"
            onError={() => {
              const failed = coverUrl;
              setBrokenUrls((prev) => new Set(prev).add(failed));
              setPhotoIndex(0);
            }}
          />
        ) : (
          <CategoryVisual
            categorySlug={categorySlug}
            size="lg"
            showLabel
            style={[styles.coverImage, { height: coverHeight }]}
          />
        )}

        <View style={styles.mediaBar} pointerEvents="box-none">
          {categoryLabel ? (
            <View
              style={[styles.categoryChip, { backgroundColor: categoryColor }]}
              pointerEvents="none"
            >
              <CategoryIcon size={14} color="#FFFFFF" strokeWidth={2.2} />
              <Text variant="meta" tone="onDark" numberOfLines={1} style={styles.categoryChipText}>
                {categoryLabel}
              </Text>
            </View>
          ) : (
            <View style={styles.chipSpacer} />
          )}

          <View style={styles.coverActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('places:like')}
              disabled={busy || loading}
              onPress={() => void onToggleLike()}
              style={pillStyle}
            >
              <Heart
                size={16}
                color={likedByMe ? colors.danger : colors.text}
                fill={likedByMe ? colors.danger : 'transparent'}
              />
              <Text variant="meta" style={styles.mediaActionCount}>
                {likeCount}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={savedByMe ? t('common:saved') : t('common:save')}
              disabled={busy || loading}
              onPress={() => void onToggleSave()}
              style={pillStyle}
            >
              <Bookmark
                size={16}
                color={savedByMe ? colors.primary : colors.text}
                fill={savedByMe ? colors.primary : 'transparent'}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('places:moreActions')}
              onPress={() => setMenuOpen(true)}
              style={pillStyle}
            >
              <MoreHorizontal size={16} color={colors.text} />
            </Pressable>
          </View>
        </View>

        {multiPhoto ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('places:previousPhoto')}
              onPress={goPrev}
              style={[styles.navBtn, styles.navLeft, { backgroundColor: colors.surface }]}
            >
              <ChevronLeft size={18} color={colors.text} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('places:nextPhoto')}
              onPress={goNext}
              style={[styles.navBtn, styles.navRight, { backgroundColor: colors.surface }]}
            >
              <ChevronRight size={18} color={colors.text} />
            </Pressable>
            <View style={styles.dots} pointerEvents="none">
              {mediaUrls.map((url, i) => (
                <View
                  key={url}
                  style={[
                    styles.dot,
                    i === safeIndex ? styles.dotActive : styles.dotIdle,
                  ]}
                />
              ))}
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text variant="headingSm" numberOfLines={2} style={styles.title}>
            {place.name}
          </Text>
          {verified ? (
            <BadgeCheck
              size={18}
              color={colors.primary}
              accessibilityLabel={t('places:verificationVerified')}
            />
          ) : null}
        </View>
        {location ? (
          <Text variant="meta" tone="muted" numberOfLines={2}>
            {location}
          </Text>
        ) : null}
      </View>

      {description ? (
        <Text variant="bodySm" tone="muted" numberOfLines={3}>
          {description}
        </Text>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : (
        <View style={styles.authorRow}>
          <Pressable
            accessibilityRole={author?.username ? 'button' : undefined}
            disabled={!author?.username}
            onPress={() => {
              if (!author?.username) return;
              onClose();
              router.push(`/users/${author.username}` as Href);
            }}
            style={styles.attribution}
          >
            <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
              {author?.avatarUrl ? (
                <Image source={{ uri: author.avatarUrl }} style={styles.avatarImage} />
              ) : (
                <UserRound size={16} color={colors.primary} />
              )}
            </View>
            <View style={styles.attributionCopy}>
              <Text variant="labelMd" numberOfLines={1}>
                {authorName ?? t('places:unknownAuthor')}
              </Text>
              <Text variant="meta" tone="muted" numberOfLines={1}>
                {addedAgo
                  ? t('places:addedRelative', { when: addedAgo })
                  : t('places:createdThisPlace')}
              </Text>
            </View>
          </Pressable>
        </View>
      )}

      <View style={styles.actions}>
        <Button
          label={t('social:viewPlace')}
          onPress={() => {
            onClose();
            router.push(`/places/${place.slug}` as Href);
          }}
          fullWidth
        />
        <Button label={t('common:close')} variant="secondary" onPress={onClose} fullWidth />
      </View>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <View style={[styles.menuBackdrop, { backgroundColor: colors.overlay }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} />
          <View
            style={[
              styles.menuSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                onShare();
              }}
              style={styles.menuItem}
            >
              <Share2 size={16} color={colors.text} />
              <Text variant="bodySm">{t('places:share')}</Text>
            </Pressable>

            {isOwner ? (
              <>
                <Pressable
                  onPress={() => {
                    setMenuOpen(false);
                    onClose();
                    router.push(`/places/${place.slug}` as Href);
                  }}
                  style={styles.menuItem}
                >
                  <Pencil size={16} color={colors.text} />
                  <Text variant="bodySm">{t('places:editPlace')}</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setMenuOpen(false);
                    onDelete();
                  }}
                  style={styles.menuItem}
                >
                  <Trash2 size={16} color={colors.danger} />
                  <Text variant="bodySm" tone="danger">
                    {t('places:deletePlace')}
                  </Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                onPress={() => {
                  setMenuOpen(false);
                  onReport();
                }}
                style={styles.menuItem}
              >
                <Flag size={16} color={colors.danger} />
                <Text variant="bodySm" tone="danger">
                  {t('places:reportPlace')}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  cover: {
    width: '100%',
    height: 200,
    borderRadius: theme.radii.md,
    overflow: 'hidden',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: 200,
  },
  mediaBar: {
    position: 'absolute',
    top: theme.spacing.sm,
    left: theme.spacing.sm,
    right: theme.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
    zIndex: 2,
  },
  categoryChip: {
    maxWidth: '48%',
    height: 28,
    paddingHorizontal: 8,
    borderRadius: theme.radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  categoryChipText: {
    fontWeight: '600',
    flexShrink: 1,
  },
  chipSpacer: {
    flex: 1,
  },
  coverActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  pill: {
    minHeight: 32,
    minWidth: 32,
    paddingHorizontal: 10,
    borderRadius: theme.radii.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    ...theme.shadows.medium,
  },
  mediaActionCount: {
    fontVariant: ['tabular-nums'],
  },
  navBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    ...theme.shadows.medium,
  },
  navLeft: {
    left: theme.spacing.sm,
  },
  navRight: {
    right: theme.spacing.sm,
  },
  dots: {
    position: 'absolute',
    bottom: theme.spacing.sm,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    zIndex: 2,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    backgroundColor: '#FFFFFF',
  },
  dotIdle: {
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  header: {
    gap: theme.spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.xs,
  },
  title: {
    flex: 1,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  attribution: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minWidth: 0,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 36,
    height: 36,
  },
  attributionCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  loader: {
    alignSelf: 'flex-start',
  },
  actions: {
    gap: theme.spacing.sm,
  },
  menuBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: theme.spacing.lg,
  },
  menuSheet: {
    borderRadius: theme.radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: theme.spacing.sm,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
  },
});
