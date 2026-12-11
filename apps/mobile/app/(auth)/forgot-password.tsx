import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react-native';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { AuthChrome } from '@/components/auth/AuthChrome';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/feedback/ToastProvider';
import { theme } from '@/constants/theme';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation(['auth', 'common']);
  const router = useRouter();
  const { requestPasswordReset } = useAuth();
  const { colors } = useAppChrome();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('auth:emailRequired'));
      return;
    }
    setLoading(true);
    try {
      const result = await requestPasswordReset(email);
      if (result.error) {
        setError(result.error);
        return;
      }
      showToast(t('auth:checkEmail'), 'success');
      router.replace('/(auth)/sign-in' as Href);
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
          <Text variant="headingLg">{t('auth:forgotPasswordTitle')}</Text>
          <Text variant="bodySm" tone="muted">
            {t('auth:forgotPasswordBody')}
          </Text>

          <View style={styles.form}>
            <TextField
              label={t('auth:email')}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
            {error ? (
              <Text variant="bodySm" tone="danger">
                {error}
              </Text>
            ) : null}
            <Button
              label={t('auth:sendResetLink')}
              loading={loading}
              onPress={() => void onSubmit()}
              fullWidth
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('backToSignIn')}
              onPress={() => router.replace('/(auth)/sign-in' as Href)}
              style={styles.backRow}
            >
              <ChevronLeft size={18} color={colors.primary} />
              <Text variant="bodySm" tone="primary">
                {t('backToSignIn')}
              </Text>
            </Pressable>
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
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xxs,
    alignSelf: 'stretch',
    minHeight: 40,
  },
});



