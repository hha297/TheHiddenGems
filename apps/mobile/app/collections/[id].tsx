import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Share2 } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useToast } from '@/components/feedback/ToastProvider';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import {
  fetchPublicCollectionDetail,
  type CollectionDetail,
  type CollectionPlaceRow,
} from '@/lib/browse-collections';
import {
  buildItineraryExportText,
  createItineraryDay,
  deleteItineraryDay,
  fetchCollectionItinerary,
  movePlaceInDay,
  setDayPlaces,
  togglePlaceInDay,
  type ItineraryDay,
} from '@/lib/collection-itinerary';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { theme } from '@/constants/theme';

export default function CollectionDetailScreen() {
  const { colors } = useAppChrome();
  const { t, i18n } = useTranslation(['places', 'common', 'auth']);
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{ id: string }>();
  const collectionId = Array.isArray(params.id) ? params.id[0] : params.id;

  const [collection, setCollection] = useState<CollectionDetail | null>(null);
  const [places, setPlaces] = useState<CollectionPlaceRow[]>([]);
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOwner = Boolean(user && collection && user.id === collection.ownerId);
  const placeNameById = useMemo(
    () => new Map(places.map((place) => [place.id, place.name])),
    [places],
  );

  const load = useCallback(async () => {
    if (!collectionId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPublicCollectionDetail(collectionId);
      if (!result) {
        setCollection(null);
        setPlaces([]);
        setDays([]);
        setError(t('auth:collectionNotFound'));
        return;
      }
      setCollection(result.collection);
      setPlaces(result.places);
      const itinerary = await fetchCollectionItinerary(collectionId).catch(() => []);
      setDays(itinerary);
    } catch {
      setError(t('auth:loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [collectionId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleShare() {
    if (!collection) return;
    const url = `https://thehiddengems.net/collections/${collection.id}`;
    try {
      await Share.share({
        message: `${collection.name}\n${url}`,
        url,
        title: collection.name,
      });
    } catch {
      // user cancelled
    }
  }

  async function handleExportItinerary() {
    if (!collection) return;
    const text = buildItineraryExportText({
      collectionTitle: collection.name,
      days: days.map((day) => ({
        title: day.title,
        dayIndex: day.dayIndex,
        placeNames: day.placeIds
          .map((id) => placeNameById.get(id))
          .filter((name): name is string => Boolean(name)),
      })),
    });
    try {
      await Share.share({ message: text, title: `${collection.name} itinerary` });
    } catch {
      // cancelled
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common:close')}
          onPress={() => router.back()}
          style={[
            styles.iconButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('places:shareCollection')}
          onPress={() => void handleShare()}
          style={[
            styles.iconButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          disabled={!collection}
        >
          <Share2 size={18} color={colors.text} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error || !collection ? (
        <View style={styles.centered}>
          <Text variant="bodyMd" tone="danger">
            {error ?? t('auth:collectionNotFound')}
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {collection.coverImageUrl ? (
            <Image source={{ uri: collection.coverImageUrl }} style={styles.hero} />
          ) : (
            <View style={[styles.hero, { backgroundColor: colors.primarySoft }]} />
          )}

          <View style={styles.body}>
            <Text variant="headingLg">{collection.name}</Text>
            {collection.description ? (
              <Text variant="bodySm" tone="muted">
                {collection.description}
              </Text>
            ) : null}
            <Text variant="meta" tone="subtle">
              {t('auth:placesCount', { count: collection.placeCount })}
              {collection.ownerUsername
                ? ` · @${collection.ownerUsername}`
                : collection.ownerDisplayName
                  ? ` · ${collection.ownerDisplayName}`
                  : ''}
            </Text>

            <Text variant="labelMd">{t('places:collectionPlacesHeading')}</Text>
            {places.length === 0 ? (
              <Text variant="bodySm" tone="muted">
                {t('auth:collectionEmpty')}
              </Text>
            ) : (
              places.map((place, index) => (
                <Pressable
                  key={place.id}
                  style={[styles.placeRow, { borderBottomColor: colors.border }]}
                  onPress={() => router.push(`/places/${place.slug}` as Href)}
                >
                  <Text variant="meta" tone="subtle" style={styles.placeIndex}>
                    {index + 1}
                  </Text>
                  {place.coverMediaUrl ? (
                    <Image source={{ uri: place.coverMediaUrl }} style={styles.placeThumb} />
                  ) : (
                    <View style={[styles.placeThumb, { backgroundColor: colors.surfaceMuted }]} />
                  )}
                  <View style={styles.placeCopy}>
                    <Text variant="labelMd" numberOfLines={2}>
                      {place.name}
                    </Text>
                    <Text variant="meta" tone="muted" numberOfLines={1}>
                      {formatPlaceLocationLine(place, i18n.language)}
                    </Text>
                  </View>
                </Pressable>
              ))
            )}

            <View style={styles.tripHeader}>
              <Text variant="labelMd">
                {t('places:tripPlan', { defaultValue: 'Trip plan' })}
              </Text>
              {days.length > 0 ? (
                <Button
                  label={t('places:exportItinerary', { defaultValue: 'Export' })}
                  variant="ghost"
                  size="sm"
                  onPress={() => void handleExportItinerary()}
                />
              ) : null}
            </View>

            {days.length === 0 ? (
              <Text variant="bodySm" tone="muted">
                {t('places:tripEmpty', {
                  defaultValue: isOwner
                    ? 'Add days to turn this collection into a trip.'
                    : 'No itinerary days yet.',
                })}
              </Text>
            ) : (
              days.map((day) => (
                <View
                  key={day.id}
                  style={[
                    styles.dayCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.dayTop}>
                    <Text variant="labelMd">{day.title?.trim() || `Day ${day.dayIndex}`}</Text>
                    {isOwner ? (
                      <Button
                        label={t('common:delete')}
                        variant="ghost"
                        size="sm"
                        loading={busy}
                        onPress={() => {
                          void (async () => {
                            setBusy(true);
                            try {
                              await deleteItineraryDay(day.id);
                              setDays((prev) => prev.filter((item) => item.id !== day.id));
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : t('common:retry'),
                                'danger',
                              );
                            } finally {
                              setBusy(false);
                            }
                          })();
                        }}
                      />
                    ) : null}
                  </View>

                  {day.placeIds.length === 0 ? (
                    <Text variant="meta" tone="muted">
                      {t('places:tripDayEmpty', { defaultValue: 'No stops yet' })}
                    </Text>
                  ) : (
                    day.placeIds.map((placeId, index) => (
                      <View key={`${day.id}-${placeId}`} style={styles.stopRow}>
                        <Text variant="bodySm" style={styles.stopLabel}>
                          {index + 1}. {placeNameById.get(placeId) ?? placeId}
                        </Text>
                        {isOwner ? (
                          <View style={styles.stopActions}>
                            <Button
                              label="↑"
                              variant="ghost"
                              size="sm"
                              disabled={busy || index === 0}
                              onPress={() => {
                                void (async () => {
                                  const nextIds = movePlaceInDay(day.placeIds, placeId, 'up');
                                  setBusy(true);
                                  try {
                                    await setDayPlaces(day.id, nextIds);
                                    setDays((prev) =>
                                      prev.map((item) =>
                                        item.id === day.id ? { ...item, placeIds: nextIds } : item,
                                      ),
                                    );
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error ? err.message : t('common:retry'),
                                      'danger',
                                    );
                                  } finally {
                                    setBusy(false);
                                  }
                                })();
                              }}
                            />
                            <Button
                              label="↓"
                              variant="ghost"
                              size="sm"
                              disabled={busy || index === day.placeIds.length - 1}
                              onPress={() => {
                                void (async () => {
                                  const nextIds = movePlaceInDay(day.placeIds, placeId, 'down');
                                  setBusy(true);
                                  try {
                                    await setDayPlaces(day.id, nextIds);
                                    setDays((prev) =>
                                      prev.map((item) =>
                                        item.id === day.id ? { ...item, placeIds: nextIds } : item,
                                      ),
                                    );
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error ? err.message : t('common:retry'),
                                      'danger',
                                    );
                                  } finally {
                                    setBusy(false);
                                  }
                                })();
                              }}
                            />
                            <Button
                              label={t('common:delete')}
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onPress={() => {
                                void (async () => {
                                  const nextIds = day.placeIds.filter((id) => id !== placeId);
                                  setBusy(true);
                                  try {
                                    await setDayPlaces(day.id, nextIds);
                                    setDays((prev) =>
                                      prev.map((item) =>
                                        item.id === day.id ? { ...item, placeIds: nextIds } : item,
                                      ),
                                    );
                                  } catch (err) {
                                    showToast(
                                      err instanceof Error ? err.message : t('common:retry'),
                                      'danger',
                                    );
                                  } finally {
                                    setBusy(false);
                                  }
                                })();
                              }}
                            />
                          </View>
                        ) : null}
                      </View>
                    ))
                  )}

                  {isOwner && places.length > 0 ? (
                    <View style={styles.pool}>
                      <Text variant="meta" tone="muted">
                        {t('places:tripPlacePool', { defaultValue: 'Tap to add/remove stops' })}
                      </Text>
                      {places.map((place) => {
                        const active = day.placeIds.includes(place.id);
                        return (
                          <Pressable
                            key={`${day.id}-pool-${place.id}`}
                            style={[
                              styles.poolChip,
                              active
                                ? { backgroundColor: colors.primary }
                                : { backgroundColor: colors.surfaceSoft },
                            ]}
                            disabled={busy}
                            onPress={() => {
                              void (async () => {
                                const nextIds = togglePlaceInDay(day.placeIds, place.id);
                                setBusy(true);
                                try {
                                  await setDayPlaces(day.id, nextIds);
                                  setDays((prev) =>
                                    prev.map((item) =>
                                      item.id === day.id ? { ...item, placeIds: nextIds } : item,
                                    ),
                                  );
                                } catch (err) {
                                  showToast(
                                    err instanceof Error ? err.message : t('common:retry'),
                                    'danger',
                                  );
                                } finally {
                                  setBusy(false);
                                }
                              })();
                            }}
                          >
                            <Text variant="meta" tone={active ? 'onPrimary' : 'muted'}>
                              {active ? '✓ ' : '+ '}
                              {place.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                      <Button
                        label={t('places:assignAllStops', { defaultValue: 'Assign all places' })}
                        variant="secondary"
                        size="sm"
                        loading={busy}
                        onPress={() => {
                          void (async () => {
                            setBusy(true);
                            try {
                              const nextIds = places.map((place) => place.id);
                              await setDayPlaces(day.id, nextIds);
                              setDays((prev) =>
                                prev.map((item) =>
                                  item.id === day.id ? { ...item, placeIds: nextIds } : item,
                                ),
                              );
                            } catch (err) {
                              showToast(
                                err instanceof Error ? err.message : t('common:retry'),
                                'danger',
                              );
                            } finally {
                              setBusy(false);
                            }
                          })();
                        }}
                      />
                    </View>
                  ) : null}
                </View>
              ))
            )}

            {isOwner ? (
              <Button
                label={t('places:addTripDay', { defaultValue: 'Add day' })}
                variant="secondary"
                loading={busy}
                onPress={() => {
                  void (async () => {
                    if (!collectionId) return;
                    setBusy(true);
                    try {
                      const day = await createItineraryDay(collectionId);
                      setDays((prev) => [...prev, day]);
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : t('common:retry'), 'danger');
                    } finally {
                      setBusy(false);
                    }
                  })();
                }}
              />
            ) : null}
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
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  iconButton: {
    height: 40,
    width: 40,
    borderRadius: theme.radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg },
  content: { paddingBottom: theme.spacing.xl },
  hero: { width: '100%', height: 220 },
  body: { padding: theme.spacing.md, gap: theme.spacing.sm },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  placeIndex: { width: 20 },
  placeThumb: {
    width: 56,
    height: 56,
    borderRadius: theme.radii.sm,
  },
  placeCopy: { flex: 1, gap: 2 },
  tripHeader: {
    marginTop: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayCard: {
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: theme.spacing.sm,
  },
  dayTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  stopLabel: { flex: 1 },
  stopActions: { flexDirection: 'row', alignItems: 'center' },
  pool: { gap: theme.spacing.sm, marginTop: theme.spacing.sm },
  poolChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.sm,
  },
});
