import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { PLACE_CATEGORIES, type PlaceCategorySlug } from '@hiddengems/categories';
import { suggestPlaces } from '@hiddengems/api/mapbox';
import type { Coordinates } from '@hiddengems/types';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/feedback/ToastProvider';
import { createPlaceFromDraft, findNearbyDuplicates } from '@/lib/create-place';
import type { PickedImage } from '@/lib/cloudinary-upload';
import { getMapboxToken } from '@/lib/env';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { theme } from '@/constants/theme';

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default function CreatePlaceScreen() {
  const { colors } = useAppChrome();
  const { t, i18n } = useTranslation(['navigation', 'common', 'places', 'categories', 'auth', 'forms']);
  const router = useRouter();
  const params = useLocalSearchParams<{
    lat?: string | string[];
    lng?: string | string[];
    name?: string | string[];
    address?: string | string[];
    locality?: string | string[];
    region?: string | string[];
    countryCode?: string | string[];
  }>();
  const { isAuthenticated, ready } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [story, setStory] = useState('');
  const [locationQuery, setLocationQuery] = useState('');
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [addressLine, setAddressLine] = useState<string | null>(null);
  const [categorySlug, setCategorySlug] = useState<PlaceCategorySlug>('nature');
  const [photos, setPhotos] = useState<PickedImage[]>([]);
  const [duplicates, setDuplicates] = useState<Array<{ id: string; slug: string; name: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seededFromMap, setSeededFromMap] = useState(false);

  const canSubmit = useMemo(
    () => Boolean(name.trim() && coordinates && categorySlug),
    [name, coordinates, categorySlug],
  );

  useEffect(() => {
    if (seededFromMap) return;
    const lat = Number(firstParam(params.lat));
    const lng = Number(firstParam(params.lng));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const address = firstParam(params.address)?.trim() || null;
    const featureName = firstParam(params.name)?.trim() || null;
    const locality = firstParam(params.locality)?.trim() || null;
    const region = firstParam(params.region)?.trim() || null;
    const countryCode = firstParam(params.countryCode)?.trim() || null;

    setCoordinates({ latitude: lat, longitude: lng });
    setAddressLine(address);
    if (featureName && !name.trim()) setName(featureName);
    const placeLine = formatPlaceLocationLine(
      { locality, region, countryCode },
      i18n.language,
    );
    setLocationQuery(
      address ||
        [featureName, placeLine].filter(Boolean).join(', ') ||
        `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    );
    setSeededFromMap(true);

    void findNearbyDuplicates({ latitude: lat, longitude: lng }, featureName ?? undefined)
      .then((nearby) => {
        setDuplicates(nearby.map((item) => ({ id: item.id, slug: item.slug, name: item.name })));
      })
      .catch(() => undefined);
  }, [
    i18n.language,
    name,
    params.address,
    params.countryCode,
    params.lat,
    params.lng,
    params.locality,
    params.name,
    params.region,
    seededFromMap,
  ]);

  if (ready && !isAuthenticated) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.pad}>
          <Text variant="headingLg">{t('navigation:contributeAddPlace')}</Text>
          <Text variant="bodySm" tone="muted">
            {t('auth:signInToContinue', { defaultValue: t('common:signIn') })}
          </Text>
          <Button label={t('common:signIn')} onPress={() => router.push('/(auth)/sign-in' as Href)} />
        </View>
      </SafeAreaView>
    );
  }

  const searchLocation = async () => {
    const token = getMapboxToken();
    if (!token || locationQuery.trim().length < 2) return;
    setLocating(true);
    try {
      const hits = await suggestPlaces({
        config: { accessToken: token },
        query: locationQuery,
        language: i18n.language,
        limit: 1,
      });
      const hit = hits[0];
      if (!hit?.coordinates) {
        setError(t('navigation:contributeNoPlacesFound'));
        return;
      }
      setCoordinates(hit.coordinates);
      setAddressLine(hit.fullAddress);
      setLocationQuery(hit.fullAddress ?? hit.name);
      const nearby = await findNearbyDuplicates(hit.coordinates, name);
      setDuplicates(nearby.map((item) => ({ id: item.id, slug: item.slug, name: item.name })));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:retry'));
    } finally {
      setLocating(false);
    }
  };

  const pickPhotos = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast(t('common:retry'), 'danger');
      return;
    }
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
  };

  const onSubmit = async () => {
    if (!coordinates) return;
    setLoading(true);
    setError(null);
    try {
      if (duplicates.length > 0) {
        // Allow continue — user already saw duplicates list.
      }
      const created = await createPlaceFromDraft({
        name,
        categorySlug,
        description,
        story,
        coordinates,
        addressLine,
        photos,
        status: 'published',
      });
      showToast(t('common:done'), 'success');
      router.replace(`/places/${created.slug}` as Href);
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
          <Text variant="headingLg">{t('navigation:contributeAddPlace')}</Text>
          <Text variant="bodySm" tone="muted">
            {t('navigation:contributeAddPlaceHint')}
          </Text>

          <TextField label={t('places:placeName', { defaultValue: 'Place name' })} value={name} onChangeText={setName} />
          <TextField
            label={t('navigation:contributePickLocationTitle')}
            value={locationQuery}
            onChangeText={setLocationQuery}
            onSubmitEditing={() => void searchLocation()}
            returnKeyType="search"
          />
          <Button
            label={locating ? t('common:loading') : t('common:search')}
            variant="secondary"
            loading={locating}
            onPress={() => void searchLocation()}
          />
          {coordinates ? (
            <Text variant="meta" tone="muted">
              {coordinates.latitude.toFixed(5)}, {coordinates.longitude.toFixed(5)}
            </Text>
          ) : null}

          <Text variant="labelMd">{t('navigation:exploreCategories')}</Text>
          <View style={styles.chips}>
            {PLACE_CATEGORIES.map((category) => (
              <Chip
                key={category.slug}
                label={t(`categories:${category.labelKey}`)}
                selected={categorySlug === category.slug}
                onPress={() => setCategorySlug(category.slug)}
              />
            ))}
          </View>

          <TextField
            label={t('places:description', { defaultValue: 'Description' })}
            value={description}
            onChangeText={setDescription}
            multiline
          />
          <TextField
            label={t('navigation:contributeShareExperience')}
            value={story}
            onChangeText={setStory}
            multiline
          />

          <Button label={t('places:addPhotos', { defaultValue: 'Add photos' })} variant="secondary" onPress={() => void pickPhotos()} />
          <View style={styles.photos}>
            {photos.map((photo) => (
              <Image key={photo.uri} source={{ uri: photo.uri }} style={styles.photo} />
            ))}
          </View>

          {duplicates.length > 0 ? (
            <View style={styles.dupes}>
              <Text variant="labelMd">{t('places:possibleDuplicates', { defaultValue: 'Possible duplicates' })}</Text>
              {duplicates.map((item) => (
                <Pressable key={item.id} onPress={() => router.push(`/places/${item.slug}` as Href)}>
                  <Text variant="bodySm" tone="primary">
                    {item.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {error ? (
            <Text variant="bodySm" tone="danger">
              {error}
            </Text>
          ) : null}

          <Button
            label={t('navigation:addPlace')}
            loading={loading}
            disabled={!canSubmit}
            onPress={() => void onSubmit()}
            fullWidth
          />
          <Button label={t('common:cancel')} variant="ghost" onPress={() => router.back()} />
          {loading ? <ActivityIndicator color={colors.primary} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  pad: {
    padding: theme.layout.pageGutterMobile,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  photo: { width: 72, height: 72, borderRadius: theme.radii.sm },
  dupes: { gap: theme.spacing.xs },
});
