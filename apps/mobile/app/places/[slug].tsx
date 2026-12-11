import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Bookmark, Heart, Share2 } from 'lucide-react-native';
import { getCategoryBySlug } from '@hiddengems/categories';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { useConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/ToastProvider';
import {
  fetchPlaceDetailBySlug,
  togglePlaceLike,
  toggleSavedPlace,
  type PlaceDetailData,
} from '@/lib/place-detail';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { theme } from '@/constants/theme';

export default function PlaceDetailScreen() {
  const { colors } = useAppChrome();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t, i18n } = useTranslation(['places', 'common', 'categories', 'auth', 'navigation']);
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirmDialog();
  const [place, setPlace] = useState<PlaceDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const next = await fetchPlaceDetailBySlug(slug);
      setPlace(next);
      if (!next) setError(t('places:notFound', { defaultValue: 'Place not found' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:retry'));
      setPlace(null);
    } finally {
      setLoading(false);
    }
  }, [slug, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const requireAuth = () => {
    confirm({
      title: t('auth:signInToContinueTitle'),
      body: t('auth:signInToContinueBody'),
      confirmLabel: t('common:signIn'),
      cancelLabel: t('auth:keepExploring'),
      onConfirm: () => {
        router.push('/(auth)/sign-in');
      },
    });
  };

  const onToggleLike = async () => {
    if (!place) return;
    if (!isAuthenticated) return requireAuth();
    setBusy(true);
    const previousLiked = place.likedByMe;
    const previousCount = place.likeCount;
    setPlace({
      ...place,
      likedByMe: !previousLiked,
      likeCount: Math.max(0, previousCount + (previousLiked ? -1 : 1)),
    });
    try {
      const liked = await togglePlaceLike(place.id, previousLiked);
      setPlace((current) =>
        current
          ? {
              ...current,
              likedByMe: liked,
              likeCount: Math.max(0, previousCount + (liked ? 1 : -1)),
            }
          : current,
      );
    } catch {
      setPlace((current) =>
        current ? { ...current, likedByMe: previousLiked, likeCount: previousCount } : current,
      );
      showToast(t('places:actionFailed'), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const onToggleSave = async () => {
    if (!place) return;
    if (!isAuthenticated) return requireAuth();
    setBusy(true);
    const previous = place.savedByMe;
    setPlace({ ...place, savedByMe: !previous });
    try {
      const saved = await toggleSavedPlace(place.id, previous);
      setPlace((current) => (current ? { ...current, savedByMe: saved } : current));
    } catch {
      setPlace((current) => (current ? { ...current, savedByMe: previous } : current));
      showToast(t('places:actionFailed'), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const location = place ? formatPlaceLocationLine(place, i18n.language) : '';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <IconButton accessibilityLabel={t('common:close')} onPress={() => router.back()}>
          <ArrowLeft size={20} color={colors.text} />
        </IconButton>
        <Text variant="labelMd" numberOfLines={1} style={styles.topTitle}>
          {place?.name ?? t('navigation:tabExplore')}
        </Text>
        <View style={styles.topActions}>
          <IconButton
            accessibilityLabel={t('places:sharePlace', { defaultValue: 'Share' })}
            disabled={!place}
            onPress={() => {
              if (!place) return;
              void Share.share({ message: `${place.name}\nhttps://thehiddengems.net/places/${place.slug}` });
            }}
          >
            <Share2 size={18} color={colors.text} />
          </IconButton>
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error || !place ? (
        <ErrorState
          title={t('common:retry')}
          body={error ?? undefined}
          retryLabel={t('common:retry')}
          onRetry={() => void load()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {place.coverMediaUrl || place.media[0]?.url ? (
            <Image
              source={{ uri: place.coverMediaUrl ?? place.media[0]?.url }}
              style={[styles.hero, { backgroundColor: colors.surfaceMuted }]}
            />
          ) : (
            <View style={[styles.hero, { backgroundColor: colors.primarySoft }]} />
          )}

          <View style={styles.section}>
            <Text variant="headingLg">{place.name}</Text>
            {location ? (
              <Text variant="meta" tone="muted">
                {location}
              </Text>
            ) : null}
            <View style={styles.badges}>
              {(() => {
                const category = place.primaryCategorySlug
                  ? getCategoryBySlug(place.primaryCategorySlug)
                  : undefined;
                return category ? (
                  <Badge
                    label={t(`categories:${category.labelKey}`, {
                      defaultValue: category.slug,
                    })}
                    tone="primary"
                  />
                ) : null;
              })()}
              {place.verificationStatus === 'verified' ? (
                <Badge label={t('places:verificationVerified')} tone="success" />
              ) : null}
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('places:like', { defaultValue: 'Like' })}
              disabled={busy}
              onPress={() => void onToggleLike()}
              style={[
                styles.actionChip,
                { borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            >
              <Heart
                size={18}
                color={place.likedByMe ? colors.danger : colors.text}
                fill={place.likedByMe ? colors.danger : 'transparent'}
              />
              <Text variant="meta">{place.likeCount}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common:saved')}
              disabled={busy}
              onPress={() => void onToggleSave()}
              style={[
                styles.actionChip,
                { borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            >
              <Bookmark
                size={18}
                color={place.savedByMe ? colors.primary : colors.text}
                fill={place.savedByMe ? colors.primary : 'transparent'}
              />
              <Text variant="meta">{place.savedByMe ? t('common:saved') : t('common:save')}</Text>
            </Pressable>
            {place.coordinates ? (
              <Button
                label={t('places:directions', { defaultValue: 'Directions' })}
                variant="secondary"
                size="sm"
                onPress={() => {
                  const { latitude, longitude } = place.coordinates!;
                  const url = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
                  void Linking.openURL(url);
                }}
              />
            ) : null}
          </View>

          {place.description ? (
            <View style={styles.section}>
              <Text variant="labelMd">{t('places:about', { defaultValue: 'About' })}</Text>
              <Text variant="bodySm" tone="body">
                {place.description}
              </Text>
            </View>
          ) : null}

          {place.media.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
              {place.media.map((item) => (
                <Image
                  key={item.id}
                  source={{ uri: item.url }}
                  style={[styles.galleryImage, { backgroundColor: colors.surfaceMuted }]}
                />
              ))}
            </ScrollView>
          ) : null}

          <View style={styles.section}>
            <Text variant="headingSm">
              {t('places:contributions', { defaultValue: 'Community' })}
            </Text>
            {place.contributions.length === 0 ? (
              <Text variant="bodySm" tone="muted">
                {t('places:noContributionsYet', { defaultValue: 'No contributions yet.' })}
              </Text>
            ) : (
              place.contributions.map((contribution) => (
                <View
                  key={contribution.id}
                  style={[
                    styles.contribution,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                    },
                  ]}
                >
                  <View style={styles.contributionHeader}>
                    <Avatar
                      uri={contribution.authorAvatarUrl}
                      name={contribution.authorDisplayName ?? contribution.authorUsername}
                      size={36}
                    />
                    <View style={styles.contributionCopy}>
                      <Text variant="labelMd">
                        {contribution.authorDisplayName ??
                          contribution.authorUsername ??
                          t('common:profile')}
                      </Text>
                      <Text variant="meta" tone="muted">
                        {new Date(contribution.createdAt).toLocaleDateString()}
                      </Text>
                    </View>
                  </View>
                  {contribution.title ? <Text variant="headingSm">{contribution.title}</Text> : null}
                  {contribution.body ? (
                    <Text variant="bodySm" tone="body">
                      {contribution.body}
                    </Text>
                  ) : null}
                  {contribution.media[0]?.url ? (
                    <Image
                      source={{ uri: contribution.media[0].url }}
                      style={[styles.contributionImage, { backgroundColor: colors.surfaceMuted }]}
                    />
                  ) : null}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  topTitle: { flex: 1 },
  topActions: { flexDirection: 'row', gap: theme.spacing.xs },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingBottom: theme.spacing.xxl },
  hero: { width: '100%', height: 240 },
  section: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.md,
    alignItems: 'center',
  },
  actionChip: {
    minHeight: 40,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  gallery: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  galleryImage: {
    width: 140,
    height: 100,
    borderRadius: theme.radii.sm,
  },
  contribution: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  contributionHeader: { flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' },
  contributionCopy: { flex: 1, gap: 2 },
  contributionImage: {
    width: '100%',
    height: 180,
    borderRadius: theme.radii.sm,
  },
});
