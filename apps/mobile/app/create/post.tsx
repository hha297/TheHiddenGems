import { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import type { PlaceSummary } from '@hiddengems/types';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/feedback/ToastProvider';
import { createPost } from '@/lib/create-post';
import type { PickedImage } from '@/lib/cloudinary-upload';
import { searchCommunityPlaces } from '@/lib/places-search';
import { theme } from '@/constants/theme';

export default function CreatePostScreen() {
  const { colors } = useAppChrome();
  const { placeId: placeIdParam, placeSlug } = useLocalSearchParams<{
    placeId?: string;
    placeSlug?: string;
  }>();
  const { t } = useTranslation(['navigation', 'common', 'places', 'auth']);
  const router = useRouter();
  const { isAuthenticated, ready } = useAuth();
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSummary[]>([]);
  const [selected, setSelected] = useState<PlaceSummary | null>(null);
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState<PickedImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!placeIdParam) return;
    // Preselected from place detail — minimal stub until slug load.
    setSelected({
      id: placeIdParam,
      slug: placeSlug ?? placeIdParam,
      name: placeSlug ?? t('places:selectedPlace', { defaultValue: 'Selected place' }),
      coordinates: { latitude: 0, longitude: 0 },
      locality: null,
      region: null,
      countryCode: null,
      status: 'published',
      primaryCategorySlug: null,
      coverMediaUrl: null,
    });
  }, [placeIdParam, placeSlug, t]);

  useEffect(() => {
    if (placeIdParam) return;
    const handle = setTimeout(() => {
      void (async () => {
        if (query.trim().length < 2) {
          setResults([]);
          return;
        }
        try {
          setResults(await searchCommunityPlaces(query, { limit: 8 }));
        } catch {
          setResults([]);
        }
      })();
    }, 280);
    return () => clearTimeout(handle);
  }, [query, placeIdParam]);

  if (ready && !isAuthenticated) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.pad}>
          <Text variant="headingLg">{t('navigation:contributeShareExperience')}</Text>
          <Button label={t('common:signIn')} onPress={() => router.push('/(auth)/sign-in' as Href)} />
        </View>
      </SafeAreaView>
    );
  }

  const onSubmit = async () => {
    if (!selected) {
      setError(t('navigation:contributeFindPlaceHint'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await createPost({ placeId: selected.id, body, photos });
      showToast(t('common:done'), 'success');
      router.replace(`/places/${selected.slug}` as Href);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('places:actionFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
          <Text variant="headingLg">{t('navigation:contributeShareExperience')}</Text>

          {!placeIdParam ? (
            <>
              <TextField
                label={t('navigation:contributeFindPlacePlaceholder')}
                value={query}
                onChangeText={setQuery}
              />
              {results.map((place) => (
                <Pressable
                  key={place.id}
                  onPress={() => setSelected(place)}
                  style={[
                    styles.result,
                    { borderColor: colors.border },
                    selected?.id === place.id && {
                      borderColor: colors.primary,
                      backgroundColor: colors.primarySoft,
                    },
                  ]}
                >
                  <Text variant="labelMd">{place.name}</Text>
                </Pressable>
              ))}
            </>
          ) : (
            <Text variant="bodySm" tone="muted">
              {selected?.name}
            </Text>
          )}

          <TextField
            label={t('places:yourExperience', { defaultValue: 'Your experience' })}
            value={body}
            onChangeText={setBody}
            multiline
          />
          <Button
            label={t('places:addPhotos', { defaultValue: 'Add photos' })}
            variant="secondary"
            onPress={async () => {
              const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
              if (!permission.granted) return;
              const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsMultipleSelection: true,
                quality: 0.85,
                selectionLimit: 6,
              });
              if (result.canceled) return;
              setPhotos(
                result.assets.map((asset) => ({
                  uri: asset.uri,
                  mimeType: asset.mimeType ?? 'image/jpeg',
                  fileName: asset.fileName,
                  fileSize: asset.fileSize,
                })),
              );
            }}
          />
          <View style={styles.photos}>
            {photos.map((photo) => (
              <Image key={photo.uri} source={{ uri: photo.uri }} style={styles.photo} />
            ))}
          </View>
          {error ? (
            <Text variant="bodySm" tone="danger">
              {error}
            </Text>
          ) : null}
          <Button label={t('common:save')} loading={loading} onPress={() => void onSubmit()} fullWidth />
          <Button label={t('common:cancel')} variant="ghost" onPress={() => router.back()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  pad: { padding: theme.layout.pageGutterMobile, gap: theme.spacing.md, paddingBottom: theme.spacing.xxl },
  result: {
    padding: theme.spacing.md,
    borderRadius: theme.radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  photo: { width: 72, height: 72, borderRadius: theme.radii.sm },
});
