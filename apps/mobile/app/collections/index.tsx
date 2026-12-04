import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Search } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  browseCollections,
  formatCollectionGeoLine,
  type CollectionDiscoveryCard,
} from '@/lib/browse-collections';
import { theme } from '@/constants/theme';

export default function CollectionsDiscoveryScreen() {
  const { t } = useTranslation(['places', 'common']);
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [items, setItems] = useState<CollectionDiscoveryCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query.trim()), 320);
    return () => clearTimeout(handle);
  }, [query]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await browseCollections({
        q: debounced || undefined,
        sort: 'recommended',
        page: 1,
        pageSize: 24,
      });
      setItems(result.collections);
    } catch {
      setError(t('places:collectionsDiscoveryError'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [debounced, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common:close')}
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <ArrowLeft size={20} color={theme.color.text} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>{t('places:collectionsDiscoverTitle')}</Text>
          <Text style={styles.subtitle}>{t('places:collectionsDiscoverSubtitle')}</Text>
        </View>
      </View>

      <View style={styles.searchRow}>
        <Search size={16} color={theme.color.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('places:collectionsSearchPlaceholder')}
          placeholderTextColor={theme.color.textMuted}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.color.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.error}>{error}</Text>
          <Pressable onPress={() => void load()} style={styles.retry}>
            <Text style={styles.retryText}>{t('common:retry')}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={styles.emptyTitle}>{t('places:collectionsEmptyTitle')}</Text>
              <Text style={styles.emptyBody}>{t('places:collectionsEmptyBody')}</Text>
            </View>
          }
          renderItem={({ item }) => {
            const geo = formatCollectionGeoLine(item);
            const image = item.coverImageUrl || item.collageUrls[0] || null;
            const creator = item.ownerUsername
              ? `@${item.ownerUsername}`
              : item.ownerDisplayName || '';
            return (
              <Pressable
                style={styles.card}
                onPress={() =>
                  router.push({ pathname: '/collections/[id]', params: { id: item.id } })
                }
                accessibilityRole="button"
                accessibilityLabel={item.name}
              >
                {image ? (
                  <Image source={{ uri: image }} style={styles.cover} />
                ) : (
                  <View style={[styles.cover, styles.coverFallback]} />
                )}
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.name}
                  </Text>
                  {item.description ? (
                    <Text style={styles.cardDescription} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}
                  <Text style={styles.meta}>
                    {t('places:collectionPlaceCount', { count: item.placeCount })}
                    {geo ? ` · ${geo}` : ''}
                  </Text>
                  {creator ? <Text style={styles.creator}>{creator}</Text> : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.color.background },
  header: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.md,
    alignItems: 'flex-start',
  },
  backButton: {
    height: 40,
    width: 40,
    borderRadius: theme.radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.color.border,
  },
  headerCopy: { flex: 1, gap: 4 },
  title: {
    fontFamily: 'DMSerifDisplay-Regular',
    fontSize: 28,
    color: theme.color.text,
  },
  subtitle: {
    fontFamily: 'Manrope',
    fontSize: 14,
    lineHeight: 20,
    color: theme.color.textMuted,
  },
  searchRow: {
    marginHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.color.border,
    backgroundColor: theme.color.surface,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Manrope',
    fontSize: 14,
    color: theme.color.text,
  },
  list: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  card: {
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    backgroundColor: theme.color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.color.border,
  },
  cover: { width: '100%', height: 168 },
  coverFallback: { backgroundColor: theme.color.primarySoft },
  cardBody: { padding: theme.spacing.md, gap: 6 },
  cardTitle: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 17,
    color: theme.color.text,
  },
  cardDescription: {
    fontFamily: 'Manrope',
    fontSize: 13,
    lineHeight: 18,
    color: theme.color.textMuted,
  },
  meta: {
    fontFamily: 'Manrope',
    fontSize: 12,
    color: theme.color.textMuted,
  },
  creator: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 12,
    color: theme.color.primary,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  error: {
    fontFamily: 'Manrope',
    color: theme.color.danger,
    textAlign: 'center',
  },
  retry: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.color.primarySoft,
  },
  retryText: {
    fontFamily: 'Manrope-SemiBold',
    color: theme.color.primary,
  },
  emptyTitle: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 16,
    color: theme.color.text,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: 'Manrope',
    fontSize: 13,
    color: theme.color.textMuted,
    textAlign: 'center',
  },
});
