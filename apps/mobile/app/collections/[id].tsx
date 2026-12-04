import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Share2 } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchPublicCollectionDetail,
  type CollectionDetail,
  type CollectionPlaceRow,
} from '@/lib/browse-collections';
import { theme } from '@/constants/theme';

export default function CollectionDetailScreen() {
  const { t } = useTranslation(['places', 'common', 'auth']);
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const collectionId = Array.isArray(params.id) ? params.id[0] : params.id;

  const [collection, setCollection] = useState<CollectionDetail | null>(null);
  const [places, setPlaces] = useState<CollectionPlaceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!collectionId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPublicCollectionDetail(collectionId);
      if (!result) {
        setCollection(null);
        setPlaces([]);
        setError(t('auth:collectionNotFound'));
        return;
      }
      setCollection(result.collection);
      setPlaces(result.places);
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

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('places:collectionsDiscoverTitle')}
          onPress={() => router.back()}
          style={styles.iconButton}
        >
          <ArrowLeft size={20} color={theme.color.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('places:shareCollection')}
          onPress={() => void handleShare()}
          style={styles.iconButton}
          disabled={!collection}
        >
          <Share2 size={18} color={theme.color.text} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.color.primary} />
        </View>
      ) : error || !collection ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error ?? t('auth:collectionNotFound')}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {collection.coverImageUrl ? (
            <Image source={{ uri: collection.coverImageUrl }} style={styles.hero} />
          ) : (
            <View style={[styles.hero, styles.heroFallback]} />
          )}

          <View style={styles.body}>
            <Text style={styles.title}>{collection.name}</Text>
            {collection.description ? (
              <Text style={styles.description}>{collection.description}</Text>
            ) : null}
            <Text style={styles.meta}>
              {t('auth:placesCount', { count: collection.placeCount })}
              {collection.ownerUsername
                ? ` · @${collection.ownerUsername}`
                : collection.ownerDisplayName
                  ? ` · ${collection.ownerDisplayName}`
                  : ''}
            </Text>

            <Text style={styles.sectionTitle}>{t('places:collectionPlacesHeading')}</Text>
            {places.length === 0 ? (
              <Text style={styles.empty}>{t('auth:collectionEmpty')}</Text>
            ) : (
              places.map((place, index) => (
                <View key={place.id} style={styles.placeRow}>
                  <Text style={styles.placeIndex}>{index + 1}</Text>
                  {place.coverMediaUrl ? (
                    <Image source={{ uri: place.coverMediaUrl }} style={styles.placeThumb} />
                  ) : (
                    <View style={[styles.placeThumb, styles.placeThumbFallback]} />
                  )}
                  <View style={styles.placeCopy}>
                    <Text style={styles.placeName} numberOfLines={2}>
                      {place.name}
                    </Text>
                    <Text style={styles.placeMeta} numberOfLines={1}>
                      {[place.locality, place.countryCode].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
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
  safe: { flex: 1, backgroundColor: theme.color.background },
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
    backgroundColor: theme.color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.color.border,
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg },
  error: { fontFamily: 'Manrope', color: theme.color.danger, textAlign: 'center' },
  content: { paddingBottom: theme.spacing.xl },
  hero: { width: '100%', height: 220 },
  heroFallback: { backgroundColor: theme.color.primarySoft },
  body: { padding: theme.spacing.md, gap: theme.spacing.sm },
  title: {
    fontFamily: 'DMSerifDisplay-Regular',
    fontSize: 30,
    color: theme.color.text,
  },
  description: {
    fontFamily: 'Manrope',
    fontSize: 15,
    lineHeight: 22,
    color: theme.color.textBody,
  },
  meta: {
    fontFamily: 'Manrope',
    fontSize: 13,
    color: theme.color.textMuted,
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    color: theme.color.text,
    marginBottom: theme.spacing.sm,
  },
  empty: { fontFamily: 'Manrope', fontSize: 13, color: theme.color.textMuted },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.color.border,
  },
  placeIndex: {
    width: 20,
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12,
    color: theme.color.textMuted,
  },
  placeThumb: {
    width: 56,
    height: 56,
    borderRadius: theme.radii.sm,
  },
  placeThumbFallback: { backgroundColor: theme.color.surfaceMuted },
  placeCopy: { flex: 1, gap: 2 },
  placeName: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    color: theme.color.text,
  },
  placeMeta: {
    fontFamily: 'Manrope',
    fontSize: 12,
    color: theme.color.textMuted,
  },
});
