import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/feedback/ToastProvider';
import { createCollection } from '@/lib/create-collection';
import { theme } from '@/constants/theme';

type Visibility = 'private' | 'unlisted' | 'public';

export default function CreateCollectionScreen() {
  const { colors } = useAppChrome();
  const { t } = useTranslation(['navigation', 'common', 'places', 'auth']);
  const router = useRouter();
  const { isAuthenticated, ready } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (ready && !isAuthenticated) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.pad}>
          <Text variant="headingLg">{t('navigation:createCollectionAction')}</Text>
          <Button label={t('common:signIn')} onPress={() => router.push('/(auth)/sign-in' as Href)} />
        </View>
      </SafeAreaView>
    );
  }

  const onSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      const created = await createCollection({ name, description, visibility });
      showToast(t('common:done'), 'success');
      router.replace(`/collections/${created.id}` as Href);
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
        <ScrollView contentContainerStyle={styles.pad}>
          <Text variant="headingLg">{t('navigation:createCollectionAction')}</Text>
          <TextField label={t('places:collectionName', { defaultValue: 'Name' })} value={name} onChangeText={setName} />
          <TextField
            label={t('places:collectionDescriptionPlaceholder')}
            value={description}
            onChangeText={setDescription}
            multiline
          />
          <Text variant="labelMd">{t('places:collectionVisibility')}</Text>
          <View style={styles.row}>
            <Chip
              label={t('places:collectionVisibilityPrivate')}
              selected={visibility === 'private'}
              onPress={() => setVisibility('private')}
            />
            <Chip
              label={t('places:collectionVisibilityUnlisted')}
              selected={visibility === 'unlisted'}
              onPress={() => setVisibility('unlisted')}
            />
            <Chip
              label={t('places:collectionVisibilityPublic')}
              selected={visibility === 'public'}
              onPress={() => setVisibility('public')}
            />
          </View>
          {error ? (
            <Text variant="bodySm" tone="danger">
              {error}
            </Text>
          ) : null}
          <Button
            label={t('places:createCollection')}
            loading={loading}
            disabled={!name.trim()}
            onPress={() => void onSubmit()}
            fullWidth
          />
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
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
});
