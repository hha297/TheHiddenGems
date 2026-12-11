import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  isPasswordValid,
  isUsernameValid,
  normalizeUsername,
  passwordsMatch,
} from '@hiddengems/core';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { AuthChrome } from '@/components/auth/AuthChrome';
import { AuthOrDivider } from '@/components/auth/AuthOrDivider';
import { PasswordRequirements } from '@/components/auth/PasswordRequirements';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/components/feedback/ToastProvider';
import { theme } from '@/constants/theme';

export default function SignUpScreen() {
  const { t } = useTranslation(['auth', 'common']);
  const router = useRouter();
  const { signUpWithPassword } = useAuth();
  const { colors } = useAppChrome();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fieldErrors = useMemo(() => {
    if (!submitted) return {} as Record<string, string>;
    const next: Record<string, string> = {};
    if (!fullName.trim()) next.fullName = t('auth:fullNameRequired');
    if (!username.trim() || !isUsernameValid(username)) next.username = t('auth:usernameInvalid');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = t('auth:emailRequired');
    if (!isPasswordValid(password)) next.password = t('auth:passwordInvalid');
    if (!passwordsMatch(password, confirmPassword)) next.confirm = t('auth:passwordsDoNotMatch');
    return next;
  }, [submitted, fullName, username, email, password, confirmPassword, t]);

  const goHome = () => router.replace('/' as Href);

  const onSubmit = async () => {
    setError(null);
    setSubmitted(true);
    const normalized = normalizeUsername(username);
    const errors: Record<string, string> = {};
    if (!fullName.trim()) errors.fullName = t('auth:fullNameRequired');
    if (!normalized || !isUsernameValid(normalized)) errors.username = t('auth:usernameInvalid');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = t('auth:emailRequired');
    if (!isPasswordValid(password)) errors.password = t('auth:passwordInvalid');
    if (!passwordsMatch(password, confirmPassword)) errors.confirm = t('auth:passwordsDoNotMatch');
    if (Object.keys(errors).length > 0) {
      setError(Object.values(errors)[0] ?? t('auth:passwordInvalid'));
      return;
    }

    setLoading(true);
    try {
      const result = await signUpWithPassword(email, password, {
        fullName,
        username: normalized,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.needsEmailConfirmation) {
        showToast(t('auth:checkEmail'), 'success');
        router.replace('/(auth)/sign-in' as Href);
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
          <Text variant="headingLg">{t('auth:createAccountTitle')}</Text>
          <Text variant="bodySm" tone="muted">
            {t('auth:createAccountBody')}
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
              label={t('auth:fullName')}
              value={fullName}
              onChangeText={setFullName}
              autoComplete="name"
            />
            {fieldErrors.fullName ? (
              <Text variant="meta" tone="danger">
                {fieldErrors.fullName}
              </Text>
            ) : null}
            <TextField
              label={t('auth:username')}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {fieldErrors.username ? (
              <Text variant="meta" tone="danger">
                {fieldErrors.username}
              </Text>
            ) : null}
            <TextField
              label={t('auth:email')}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
            {fieldErrors.email ? (
              <Text variant="meta" tone="danger">
                {fieldErrors.email}
              </Text>
            ) : null}
            <TextField
              label={t('auth:password')}
              secureTextEntry
              autoComplete="new-password"
              value={password}
              onChangeText={setPassword}
            />
            <PasswordRequirements password={password} />
            {fieldErrors.password ? (
              <Text variant="meta" tone="danger">
                {fieldErrors.password}
              </Text>
            ) : null}
            <TextField
              label={t('auth:confirmPassword')}
              secureTextEntry
              autoComplete="new-password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            {fieldErrors.confirm ? (
              <Text variant="meta" tone="danger">
                {fieldErrors.confirm}
              </Text>
            ) : null}
            {error && !fieldErrors.fullName && !fieldErrors.username && !fieldErrors.email ? (
              <Text variant="bodySm" tone="danger">
                {error}
              </Text>
            ) : null}
            <Button
              label={t('auth:createAccount')}
              loading={loading}
              onPress={() => void onSubmit()}
              fullWidth
            />
            <Link href="/(auth)/sign-in" asChild>
              <Pressable accessibilityRole="button">
                <Text variant="bodySm" tone="primary" align="center">
                  {t('auth:hasAccount')} {t('common:signIn')}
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
});
