import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuth, type OAuthProvider } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { GoogleGlyph, GitHubGlyph } from '@/components/auth/OAuthIcons';
import { Button } from '@/components/ui/Button';
import { theme } from '@/constants/theme';

export function SocialAuthButtons({
  onError,
  onSuccess,
}: {
  onError?: (message: string) => void;
  onSuccess?: () => void;
}) {
  const { t } = useTranslation('auth');
  const { signInWithOAuth } = useAuth();
  const { themeMode, colors } = useAppChrome();
  const [pending, setPending] = useState<OAuthProvider | null>(null);

  const start = async (provider: OAuthProvider) => {
    if (pending) return;
    setPending(provider);
    try {
      const result = await signInWithOAuth(provider);
      if (result.error) {
        onError?.(result.error);
        return;
      }
      if (result.completed) onSuccess?.();
    } finally {
      setPending(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <Button
        label={pending === 'google' ? t('oauthRedirectingGoogle') : t('continueWithGoogle')}
        variant="secondary"
        loading={pending === 'google'}
        disabled={pending != null}
        leftIcon={<GoogleGlyph />}
        onPress={() => void start('google')}
        fullWidth
      />
      <Button
        label={pending === 'github' ? t('oauthRedirectingGitHub') : t('continueWithGitHub')}
        variant="secondary"
        loading={pending === 'github'}
        disabled={pending != null}
        leftIcon={<GitHubGlyph color={themeMode === 'dark' ? colors.text : '#24292F'} />}
        onPress={() => void start('github')}
        fullWidth
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.spacing.sm },
});
