import { Stack } from 'expo-router';
import { useAppChrome } from '@/components/providers/AppProviders';

export default function AuthLayout() {
  const { colors } = useAppChrome();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}