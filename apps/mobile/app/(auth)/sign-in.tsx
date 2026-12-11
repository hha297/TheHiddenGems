import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { AuthChrome } from '@/components/auth/AuthChrome';
import { AuthOrDivider } from '@/components/auth/AuthOrDivider';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/feedback/ToastProvider';
import { theme } from '@/constants/theme';

export default function SignInScreen() {
  const { t } = useTranslation(['auth', 'common']);
  const router = useRouter();
  const { signInWithPassword } = useAuth();
  const { colors } = useAppChrome();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const goHome = () => router.replace('/' as Href);

  const onSubmit = async () => {
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('auth:emailRequired'));
      return;
    }
    if (!password) {
      setError(t('auth:passwordInvalid'));
      return;
    }
    setLoading(true);
    try {
      const result = await signInWithPassword(email, password);
      if (result.error) {
        setError(result.error);
        return;
      }
      showToast(t('common:done'), 'success');
      goHome();
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AuthChrome />
          <Text variant="headingLg">{t('auth:signInTitle')}</Text>
          <Text variant="bodySm" tone="muted">
            {t('auth:signInBody')}
          </Text>

          <View style={styles.form}>
            <SocialAuthButtons
              onError={(message) => setError(message)}
              onSuccess={() => {
                showToast(t('common:done'), 'success');
                goHome();
              }}
            />
            <AuthOrDivider />
            <TextField
              label={t('auth:email')}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <View style={styles.passwordBlock}>
              <TextField
                label={t('auth:password')}
                secureTextEntry
                autoComplete="password"
                value={password}
                onChangeText={setPassword}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('auth:forgotPassword')}
                onPress={() => router.push('/(auth)/forgot-password' as Href)}
                style={styles.forgot}
              >
                <Text variant="bodySm" tone="primary">
                  {t('auth:forgotPassword')}
                </Text>
              </Pressable>
            </View>
            {error ? (
              <Text variant="bodySm" tone="danger">
                {error}
              </Text>
            ) : null}
            <Button label={t('common:signIn')} loading={loading} onPress={() => void onSubmit()} fullWidth />
            <Link href="/(auth)/sign-up" asChild>
              <Pressable accessibilityRole="button">
                <Text variant="bodySm" tone="primary" align="center">
                  {t('auth:noAccount')} {t('auth:createAccount')}
                </Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.sm,
  },
  form: {
    marginTop: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  passwordBlock: { gap: theme.spacing.xs },
  forgot: { alignSelf: 'flex-end', paddingVertical: theme.spacing.xs },
});
