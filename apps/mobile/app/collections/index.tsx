import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Search } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppChrome } from '@/components/providers/AppProviders';
import { AppTextInput } from '@/components/ui/AppTextInput';
import {
  browseCollections,
  formatCollectionGeoLine,
  type CollectionDiscoveryCard,
} from '@/lib/browse-collections';
import { theme } from '@/constants/theme';

export default function CollectionsDiscoveryScreen() {
  const { colors } = useAppChrome();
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common:close')}
          onPress={() => router.back()}
          style={[
            styles.backButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: colors.text }]}>
            {t('places:collectionsDiscoverTitle')}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {t('places:collectionsDiscoverSubtitle')}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.searchRow,
          { borderColor: colors.border, backgroundColor: colors.surface },
        ]}
      >
        <Search size={16} color={colors.textMuted} />
        <AppTextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('places:collectionsSearchPlaceholder')}
          placeholderTextColor={colors.textSubtle}
          style={styles.searchInput}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
        />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>
          <Pressable
            onPress={() => void load()}
            style={[styles.retry, { backgroundColor: colors.primarySoft }]}
          >
            <Text style={[styles.retryText, { color: colors.primary }]}>{t('common:retry')}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {t('places:collectionsEmptyTitle')}
              </Text>
              <Text style={[styles.emptyBody, { color: colors.textMuted }]}>
                {t('places:collectionsEmptyBody')}
              </Text>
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
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
                onPress={() =>
                  router.push({ pathname: '/collections/[id]', params: { id: item.id } })
                }
                accessibilityRole="button"
                accessibilityLabel={item.name}
              >
                {image ? (
                  <Image source={{ uri: image }} style={styles.cover} />
                ) : (
                  <View style={[styles.cover, { backgroundColor: colors.primarySoft }]} />
                )}
                <View style={styles.cardBody}>
                  <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
                    {item.name}
                  </Text>
                  {item.description ? (
                    <Text style={[styles.cardDescription, { color: colors.textMuted }]} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    {t('places:collectionPlaceCount', { count: item.placeCount })}
                    {geo ? ` · ${geo}` : ''}
                  </Text>
                  {creator ? (
                    <Text style={[styles.creator, { color: colors.primary }]}>{creator}</Text>
                  ) : null}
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
  safe: { flex: 1 },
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
    borderWidth: StyleSheet.hairlineWidth,
  },
  headerCopy: { flex: 1, gap: 4 },
  title: {
    fontFamily: theme.fonts.sansBold,
    fontSize: 28,
  },
  subtitle: {
    fontFamily: theme.fonts.sans,
    fontSize: 14,
    lineHeight: 20,
  },
  searchRow: {
    marginHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    height: 44,
  },
  searchInput: {
    flex: 1,
  },
  list: {
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  card: {
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  cover: { width: '100%', height: 168 },
  cardBody: { padding: theme.spacing.md, gap: 6 },
  cardTitle: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 17,
  },
  cardDescription: {
    fontFamily: theme.fonts.sans,
    fontSize: 13,
    lineHeight: 18,
  },
  meta: {
    fontFamily: theme.fonts.sans,
    fontSize: 12,
  },
  creator: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 12,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  error: {
    fontFamily: theme.fonts.sans,
    textAlign: 'center',
  },
  retry: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.sm,
  },
  retryText: {
    fontFamily: theme.fonts.sansSemiBold,
  },
  emptyTitle: {
    fontFamily: theme.fonts.sansSemiBold,
    fontSize: 16,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: theme.fonts.sans,
    fontSize: 13,
    textAlign: 'center',
  },
});