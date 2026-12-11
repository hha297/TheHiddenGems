import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

type ToastTone = 'default' | 'success' | 'danger';

type ToastItem = {
  id: number;
  message: string;
  tone: ToastTone;
};

type ToastContextValue = {
  showToast: (message: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used within ToastProvider');
  return value;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppChrome();
  const [toast, setToast] = useState<ToastItem | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const idRef = useRef(0);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toneStyles = useMemo(
    () => ({
      default: {
        backgroundColor: colors.surface,
        borderColor: colors.border,
      },
      success: {
        backgroundColor: colors.successSoft,
        borderColor: colors.border,
      },
      danger: {
        backgroundColor: colors.danger,
        borderColor: colors.danger,
      },
    }),
    [colors],
  );

  const hide = useCallback(() => {
    Animated.timing(opacity, {
      toValue: 0,
      duration: theme.motion.durationFast,
      useNativeDriver: true,
    }).start(() => setToast(null));
  }, [opacity]);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'default') => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      idRef.current += 1;
      setToast({ id: idRef.current, message, tone });
      opacity.setValue(0);
      Animated.timing(opacity, {
        toValue: 1,
        duration: theme.motion.durationNormal,
        useNativeDriver: true,
      }).start();
      hideTimer.current = setTimeout(hide, 2800);
    },
    [hide, opacity],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.host,
            {
              bottom: Math.max(insets.bottom, theme.spacing.md) + 72,
              opacity,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={hide}
            style={[styles.toast, toneStyles[toast.tone]]}
          >
            <Text variant="bodySm" tone={toast.tone === 'danger' ? 'onPrimary' : 'ink'}>
              {toast.message}
            </Text>
          </Pressable>
        </Animated.View>
      ) : (
        <View />
      )}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: theme.spacing.lg,
    right: theme.spacing.lg,
    zIndex: theme.zIndex.toast,
    alignItems: 'center',
  },
  toast: {
    maxWidth: 420,
    width: '100%',
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    ...theme.shadows.medium,
  },
});