import { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  View,
  type LayoutChangeEvent,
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
  MapPin,
  MoreHorizontal,
  Pencil,
  Share2,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react-native';
import { getCategoryBySlug, getCategoryColor } from '@hiddengems/categories';
import type { DiscoverPlaceCard } from '@/lib/browse-places';
import { getCategoryLucideIcon } from '@/components/maps/CategoryMapPin';
import { CategoryVisual } from '@/components/place/CategoryVisual';
import { useConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/ToastProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useAuth } from '@/components/providers/AuthProvider';
import { Text } from '@/components/ui/Text';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { formatRelativeTime } from '@/lib/format-relative-time';
import {
  deleteOwnedPlace,
  submitPlaceReport,
  togglePlaceLike,
  toggleSavedPlace,
} from '@/lib/place-detail';
import { theme } from '@/constants/theme';

/**
 * Fresh rewrite of web discovery `PlaceCard`:
 *   [ media 4:3 — photo OR CategoryVisual + overlays ]
 *   [ body — title ··· / address / author · contrib ]
 */
export function PlaceCard({
  place,
  onPress,
  onChanged,
  onDeleted,
}: {
  place: DiscoverPlaceCard;
  onPress: () => void;
  onChanged?: (patch: Partial<DiscoverPlaceCard>) => void;
  onDeleted?: () => void;
}) {
  const { t, i18n } = useTranslation(['categories', 'places', 'common', 'auth']);
  const { colors } = useAppChrome();
  const { isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirmDialog();
  const router = useRouter();

  const [liked, setLiked] = useState(place.likedByMe);
  const [likeCount, setLikeCount] = useState(place.likeCount);
  const [saved, setSaved] = useState(place.savedByMe);
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [brokenUrls, setBrokenUrls] = useState<Set<string>>(() => new Set());
  const [photoIndex, setPhotoIndex] = useState(0);
  const [mediaWidth, setMediaWidth] = useState(0);

  const mediaUrls = (place.mediaUrls?.length
    ? place.mediaUrls
    : place.coverMediaUrl
      ? [place.coverMediaUrl]
      : []
  )
    .map((u) => u.trim())
    .filter(Boolean)
    .filter((u) => !brokenUrls.has(u));

  useEffect(() => {
    setLiked(place.likedByMe);
    setLikeCount(place.likeCount);
    setSaved(place.savedByMe);
    setBrokenUrls(new Set());
    setPhotoIndex(0);
    setMenuOpen(false);
  }, [place.id, place.likedByMe, place.likeCount, place.savedByMe, place.coverMediaUrl, place.mediaUrls]);

  const onMediaLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== mediaWidth) setMediaWidth(w);
  };

  const mediaHeight = mediaWidth > 0 ? Math.round((mediaWidth * 3) / 4) : 0;
  const safeIndex = mediaUrls.length === 0 ? 0 : Math.min(photoIndex, mediaUrls.length - 1);
  const activeUrl = mediaUrls[safeIndex] ?? null;
  const showPhoto = Boolean(activeUrl);
  const multiPhoto = mediaUrls.length > 1;

  const goPrev = () => {
    if (!multiPhoto) return;
    setPhotoIndex((i) => (i - 1 + mediaUrls.length) % mediaUrls.length);
  };
  const goNext = () => {
    if (!multiPhoto) return;
    setPhotoIndex((i) => (i + 1) % mediaUrls.length);
  };

  const category = place.primaryCategorySlug
    ? getCategoryBySlug(place.primaryCategorySlug)
    : undefined;
  const categoryLabel = category
    ? t(`categories:${category.labelKey}`, { defaultValue: category.slug })
    : null;
  const CategoryIcon = getCategoryLucideIcon(place.primaryCategorySlug);
  const categoryColor = getCategoryColor(place.primaryCategorySlug);
  const location = formatPlaceLocationLine(place, i18n.language);
  const verified = place.verificationStatus === 'verified';
  const isOwner = Boolean(user?.id && place.createdById === user.id);
  const author = place.createdBy;
  const authorName =
    author?.displayName?.trim() ||
    author?.username?.trim() ||
    t('places:unknownAuthor');
  const addedAgo = formatRelativeTime(place.createdAt, i18n.language);

  const requireAuth = () => {
    confirm({
      title: t('auth:signInToContinueTitle'),
      body: t('auth:signInToContinueBody'),
      confirmLabel: t('common:signIn'),
      cancelLabel: t('common:cancel'),
      onConfirm: () => router.push('/(auth)/sign-in' as Href),
    });
  };

  const onToggleLike = async () => {
    if (!isAuthenticated) return requireAuth();
    if (busy) return;
    const prevLiked = liked;
    const prevCount = likeCount;
    const nextLiked = !prevLiked;
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));
    setLiked(nextLiked);
    setLikeCount(nextCount);
    onChanged?.({ likedByMe: nextLiked, likeCount: nextCount });
    setBusy(true);
    try {
      const result = await togglePlaceLike(place.id, prevLiked);
      const synced = Math.max(0, prevCount + (result ? 1 : -1));
      setLiked(result);
      setLikeCount(synced);
      onChanged?.({ likedByMe: result, likeCount: synced });
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
      onChanged?.({ likedByMe: prevLiked, likeCount: prevCount });
      showToast(t('places:actionFailed'), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const onToggleSave = async () => {
    if (!isAuthenticated) return requireAuth();
    if (busy) return;
    const prev = saved;
    setSaved(!prev);
    onChanged?.({ savedByMe: !prev });
    setBusy(true);
    try {
      const result = await toggleSavedPlace(place.id, prev);
      setSaved(result);
      onChanged?.({ savedByMe: result });
    } catch {
      setSaved(prev);
      onChanged?.({ savedByMe: prev });
      showToast(t('places:actionFailed'), 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* —— MEDIA (exact 4:3 via measured width) —— */}
      <View
        onLayout={onMediaLayout}
        style={[
          styles.media,
          { backgroundColor: colors.surfaceSoft },
          mediaHeight > 0 ? { height: mediaHeight } : styles.mediaFallback,
        ]}
      >
        {mediaHeight > 0 ? (
          showPhoto ? (
            <Image
              source={{ uri: activeUrl! }}
              style={{ width: mediaWidth, height: mediaHeight }}
              resizeMode="cover"
              onError={() => {
                const failed = activeUrl!;
                setBrokenUrls((prev) => new Set(prev).add(failed));
                setPhotoIndex(0);
              }}
            />
          ) : (
            <CategoryVisual
              categorySlug={place.primaryCategorySlug}
              size="md"
              showLabel
              style={{ width: mediaWidth, height: mediaHeight }}
            />
          )
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={place.name}
          onPress={onPress}
          style={styles.mediaHit}
        />

        <View style={styles.mediaBar} pointerEvents="box-none">
          {categoryLabel ? (
            <View
              style={[styles.chip, { backgroundColor: categoryColor }]}
              pointerEvents="none"
            >
              <CategoryIcon size={14} color="#FFFFFF" strokeWidth={2.2} />
              <Text variant="meta" tone="onDark" numberOfLines={1} style={styles.chipText}>
                {categoryLabel}
              </Text>
            </View>
          ) : (
            <View style={styles.chipSpacer} />
          )}

          <View style={styles.mediaActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('places:like')}: ${likeCount}`}
              disabled={busy}
              onPress={() => void onToggleLike()}
              style={[styles.pill, { backgroundColor: colors.surface }]}
            >
              <Heart
                size={14}
                color={liked ? colors.primary : colors.text}
                fill={liked ? colors.primary : 'transparent'}
              />
              <Text variant="meta" style={{ color: colors.text, fontWeight: '600' }}>
                {likeCount}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={saved ? t('common:saved') : t('common:save')}
              disabled={busy}
              onPress={() => void onToggleSave()}
              style={[styles.iconBtn, { backgroundColor: colors.surface }]}
            >
              <Bookmark
                size={14}
                color={saved ? colors.primary : colors.text}
                fill={saved ? colors.primary : 'transparent'}
              />
            </Pressable>
          </View>
        </View>

        {showPhoto && multiPhoto ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common:previous')}
              onPress={goPrev}
              style={[styles.navBtn, styles.navLeft, { backgroundColor: colors.surface }]}
            >
              <ChevronLeft size={18} color={colors.text} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common:next')}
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

      {/* —— BODY —— */}
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Pressable onPress={onPress} style={styles.titleBlock}>
            <Text variant="labelMd" numberOfLines={2} style={styles.title}>
              {place.name}
            </Text>
            {verified ? (
              <BadgeCheck
                size={16}
                color={colors.primary}
                accessibilityLabel={t('places:verificationVerified')}
              />
            ) : null}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('places:moreActions')}
            onPress={() => setMenuOpen(true)}
            hitSlop={8}
            style={styles.moreBtn}
          >
            <MoreHorizontal size={16} color={colors.textMuted} />
          </Pressable>
        </View>

        {location ? (
          <Pressable onPress={onPress} style={styles.locationRow}>
            <MapPin size={14} color={colors.textMuted} />
            <Text variant="meta" tone="muted" numberOfLines={2} style={styles.locationText}>
              {location}
            </Text>
          </Pressable>
        ) : null}

        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Pressable
            accessibilityRole={author?.username ? 'button' : undefined}
            disabled={!author?.username}
            onPress={() => {
              if (!author?.username) return;
              router.push(`/users/${author.username}` as Href);
            }}
            style={styles.author}
          >
            <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
              {author?.avatarUrl ? (
                <Image source={{ uri: author.avatarUrl }} style={styles.avatarImg} />
              ) : (
                <UserRound size={16} color={colors.primary} />
              )}
            </View>
            <View style={styles.authorCopy}>
              <Text variant="labelMd" numberOfLines={1}>
                {authorName}
              </Text>
              <Text variant="meta" tone="muted" numberOfLines={1}>
                {addedAgo ?? t('places:createdThisPlace')}
              </Text>
            </View>
          </Pressable>
          <View style={styles.contrib}>
            <Users size={12} color={colors.textMuted} />
            <Text variant="meta" tone="muted">
              {place.contributionCount}
            </Text>
          </View>
        </View>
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
            {isOwner ? (
              <>
                <Pressable
                  onPress={() => {
                    setMenuOpen(false);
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
                  }}
                  style={styles.menuItem}
                >
                  <Trash2 size={16} color={colors.danger} />
                  <Text variant="bodySm" tone="danger">
                    {t('places:deletePlace')}
                  </Text>
                </Pressable>
                <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
              </>
            ) : null}
            <Pressable
              onPress={() => {
                setMenuOpen(false);
                void Share.share({
                  message: `${place.name}\nhttps://thehiddengems.net/places/${place.slug}`,
                });
              }}
              style={styles.menuItem}
            >
              <Share2 size={16} color={colors.text} />
              <Text variant="bodySm">{t('places:share')}</Text>
            </Pressable>
            {!isOwner ? (
              <Pressable
                onPress={() => {
                  setMenuOpen(false);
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
                      } catch {
                        showToast(t('places:actionFailed'), 'danger');
                      }
                    },
                  });
                }}
                style={styles.menuItem}
              >
                <Flag size={16} color={colors.danger} />
                <Text variant="bodySm" tone="danger">
                  {t('places:reportPlace')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: theme.radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    ...theme.shadows.low,
  },
  media: {
    width: '100%',
    overflow: 'hidden',
  },
  mediaFallback: {
    aspectRatio: 4 / 3,
  },
  mediaBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chip: {
    maxWidth: '58%',
    height: 28,
    paddingHorizontal: 8,
    borderRadius: theme.radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chipText: {
    fontWeight: '600',
    flexShrink: 1,
  },
  chipSpacer: {
    flex: 1,
  },
  mediaActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  pill: {
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaHit: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
  },
  navBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    zIndex: 3,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navLeft: {
    left: 10,
  },
  navRight: {
    right: 10,
  },
  dots: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 10,
    zIndex: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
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
  body: {
    padding: 16,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    // First-line align: ··· matches title lineHeight (22), not a taller hit box.
    alignItems: 'flex-start',
    gap: 4,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  title: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  moreBtn: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  locationText: {
    flex: 1,
    lineHeight: 20,
  },
  footer: {
    marginTop: 2,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  author: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 32,
    height: 32,
  },
  authorCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  contrib: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  menuBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  menuSheet: {
    marginHorizontal: 16,
    marginBottom: 24,
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
  },
});
