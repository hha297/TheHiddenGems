import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetBackdrop,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

export type SheetSize = 'compact' | 'expanded' | 'full';

const SNAP_POINTS: Record<SheetSize, (string | number)[]> = {
  compact: ['48%'],
  expanded: ['64%', '88%'],
  full: ['92%'],
};

type SheetContextValue = {
  present: (options: {
    id: string;
    title?: string;
    size?: SheetSize;
    children: React.ReactNode;
    onDismiss?: () => void;
  }) => void;
  dismiss: () => void;
  /** Whether a full-height sheet is covering the tab bar. */
  coversTabBar: boolean;
};

const SheetContext = createContext<SheetContextValue | null>(null);

export function useAppSheet() {
  const value = useContext(SheetContext);
  if (!value) throw new Error('useAppSheet must be used within SheetProvider');
  return value;
}

export function SheetProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppChrome();
  const ref = useRef<BottomSheetModal>(null);
  const [title, setTitle] = useState<string | undefined>();
  const [content, setContent] = useState<React.ReactNode>(null);
  const [size, setSize] = useState<SheetSize>('expanded');
  const [coversTabBar, setCoversTabBar] = useState(false);
  const onDismissRef = useRef<(() => void) | undefined>(undefined);

  const dismiss = useCallback(() => {
    ref.current?.dismiss();
  }, []);

  const present = useCallback<SheetContextValue['present']>((options) => {
    setTitle(options.title);
    setContent(options.children);
    setSize(options.size ?? 'expanded');
    setCoversTabBar((options.size ?? 'expanded') === 'full');
    onDismissRef.current = options.onDismiss;
    requestAnimationFrame(() => {
      ref.current?.present();
    });
  }, []);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.32} />
    ),
    [],
  );

  const value = useMemo(
    () => ({
      present,
      dismiss,
      coversTabBar,
    }),
    [present, dismiss, coversTabBar],
  );

  return (
    <BottomSheetModalProvider>
      <SheetContext.Provider value={value}>
        {children}
        <BottomSheetModal
          ref={ref}
          snapPoints={SNAP_POINTS[size]}
          enablePanDownToClose
          backdropComponent={renderBackdrop}
          handleIndicatorStyle={[styles.handle, { backgroundColor: colors.borderStrong }]}
          backgroundStyle={[
            styles.background,
            { backgroundColor: colors.surface },
          ]}
          onDismiss={() => {
            setCoversTabBar(false);
            setContent(null);
            onDismissRef.current?.();
          }}
        >
          <BottomSheetView style={[styles.content, { paddingBottom: Math.max(insets.bottom, theme.spacing.lg) }]}>
            {title ? (
              <View style={styles.titleRow}>
                <Text variant="headingSm">{title}</Text>
              </View>
            ) : null}
            {content}
          </BottomSheetView>
        </BottomSheetModal>
      </SheetContext.Provider>
    </BottomSheetModalProvider>
  );
}

const styles = StyleSheet.create({
  background: {
    borderTopLeftRadius: theme.radii.lg,
    borderTopRightRadius: theme.radii.lg,
  },
  handle: {
    width: 40,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  titleRow: {
    paddingTop: theme.spacing.xs,
  },
});
