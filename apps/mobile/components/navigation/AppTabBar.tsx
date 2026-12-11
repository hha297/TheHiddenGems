import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bookmark, Map, Newspaper, Plus, UserRound } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { useRouter, type Href } from 'expo-router';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useAppSheet } from '@/components/sheets/SheetProvider';
import { CreateActionSheetContent, type CreateAction } from '@/components/sheets/CreateActionSheet';
import { useAuth } from '@/components/providers/AuthProvider';
import { useConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { theme } from '@/constants/theme';

/**
 * Expo Router tabBar props (SDK 58) expose navigateToTab + emitter
 * rather than a classic React Navigation `navigation` object.
 */
type AppTabBarProps = {
  state: {
    index: number;
    routes: Array<{ key: string; name: string; params?: object }>;
  };
  descriptors: Record<
    string,
    {
      options: {
        tabBarAccessibilityLabel?: string;
      };
    }
  >;
  navigateToTab: (routeKey: string) => void;
  emitter?: {
    emit: (event: {
      type: string;
      target?: string;
      canPreventDefault?: boolean;
    }) => { defaultPrevented?: boolean };
  };
};

type TabName = 'index' | 'feed' | 'saved' | 'profile';

const TAB_META: Record<
  TabName,
  {
    labelKey: 'tabExplore' | 'tabFeed' | 'tabSaved' | 'tabProfile';
    Icon: typeof Map;
  }
> = {
  index: { labelKey: 'tabExplore', Icon: Map },
  feed: { labelKey: 'tabFeed', Icon: Newspaper },
  saved: { labelKey: 'tabSaved', Icon: Bookmark },
  profile: { labelKey: 'tabProfile', Icon: UserRound },
};

const FLOAT_HEIGHT = 56;
const FLOAT_RADIUS = FLOAT_HEIGHT / 2;
const CREATE_SIZE = 56;
/**
 * Same inset on every side so the active capsule curve stays parallel
 * to the outer pill (innerRadius = outerRadius − inset).
 */
const ACTIVE_INSET = 5;
const ACTIVE_SIZE = FLOAT_HEIGHT - ACTIVE_INSET * 2;
const ACTIVE_RADIUS = FLOAT_RADIUS - ACTIVE_INSET;
/**
 * Slot == active size so end tabs sit flush with ACTIVE_INSET from the pill edge
 * (horizontal inset matches vertical → parallel corner curves).
 * Extra breathing room comes from TAB_GAP, not from widening the slot.
 */
const SLOT_WIDTH = ACTIVE_SIZE;
const TAB_GAP = 12;
/** Wider center so feed/saved sit farther from +. */
const CREATE_SLOT_WIDTH = SLOT_WIDTH + 20;
/** Slight lift above the float bar — keep + mostly seated on the pill. */
const CREATE_OVERHANG = 16;
const FLOAT_PAD_X = ACTIVE_INSET;
/** 5 items → 4 gaps between them. */
const FLOAT_WIDTH =
  FLOAT_PAD_X * 2 + SLOT_WIDTH * 4 + CREATE_SLOT_WIDTH + TAB_GAP * 4;
/** Extra lift above the home-indicator / nav inset. */
const FLOAT_BOTTOM_LIFT = theme.spacing.sm;

export function AppTabBar({ state, descriptors, navigateToTab, emitter }: AppTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, themeMode } = useAppChrome();
  const { t } = useTranslation(['navigation', 'auth', 'common']);
  const isDark = themeMode === 'dark';
  const { present, dismiss, coversTabBar } = useAppSheet();
  const { confirm } = useConfirmDialog();
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  if (coversTabBar) {
    return null;
  }

  const requireSignIn = (
    bodyKey: 'signInToAddPlaceBody' | 'signInToContinueBody' = 'signInToContinueBody',
  ) => {
    confirm({
      title: t(
        bodyKey === 'signInToAddPlaceBody'
          ? 'auth:signInToAddPlaceTitle'
          : 'auth:signInToContinueTitle',
      ),
      body: t(`auth:${bodyKey}`),
      confirmLabel: t('common:signIn'),
      cancelLabel: t('auth:keepExploring'),
      onConfirm: () => {
        router.push('/(auth)/sign-in' as Href);
      },
    });
  };

  const openCreateSheet = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    present({
      id: 'create-actions',
      title: t('createActionTitle'),
      size: 'compact',
      children: (
        <CreateActionSheetContent
          onSelect={(action: CreateAction) => {
            dismiss();
            if (!isAuthenticated) {
              requireSignIn(
                action === 'place' ? 'signInToAddPlaceBody' : 'signInToContinueBody',
              );
              return;
            }
            if (action === 'place') router.push('/create/place' as Href);
            else if (action === 'post') router.push('/create/post' as Href);
            else router.push('/create/collection' as Href);
          }}
        />
      ),
    });
  };

  const renderTab = (name: TabName) => {
    const route = state.routes.find((item) => item.name === name);
    if (!route) return null;

    const meta = TAB_META[name];
    const focused = state.routes[state.index]?.key === route.key;
    const label = t(meta.labelKey);
    const options = descriptors[route.key]?.options;

    return (
      <View key={route.key} style={styles.tab}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: focused }}
          accessibilityLabel={options?.tabBarAccessibilityLabel ?? label}
          onPress={() => {
            const event = emitter?.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event?.defaultPrevented) {
              navigateToTab(route.key);
            }
          }}
          android_ripple={{
            color: colors.primarySoft,
            borderless: true,
            radius: ACTIVE_RADIUS,
          }}
          style={[
            styles.tabIconWrap,
            focused && { backgroundColor: colors.primarySoft },
          ]}
        >
          <meta.Icon
            size={22}
            color={focused ? colors.primary : colors.textMuted}
            strokeWidth={focused ? 2.5 : 2}
          />
        </Pressable>
      </View>
    );
  };

  const bottomPad = Math.max(insets.bottom, theme.spacing.sm) + FLOAT_BOTTOM_LIFT;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          paddingBottom: bottomPad,
          // Room so the overhanging + isn't clipped by the nav host.
          paddingTop: CREATE_OVERHANG,
        },
      ]}
    >
      {/*
        Solid bg on the shell itself. Android MapView sits above RN views with
        elevation 0 — use a low lift only (high elevation = gray fog).
      */}
      <View
        style={[
          styles.floatShell,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
          Platform.OS === 'android' ? styles.androidLift : styles.iosShadow,
        ]}
      >
        <View style={styles.floatRow}>
          {renderTab('index')}
          {renderTab('feed')}

          <View style={styles.createSlot}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('tabCreate')}
              onPress={openCreateSheet}
              style={[
                styles.createButton,
                {
                  backgroundColor: colors.primary,
                  borderColor: isDark ? 'rgba(243,242,234,0.4)' : colors.surface,
                  top: -CREATE_OVERHANG,
                },
                Platform.OS === 'android' ? styles.createLiftAndroid : null,
              ]}
            >
              <Plus size={26} color={colors.textOnPrimary} strokeWidth={2.5} />
            </Pressable>
          </View>

          {renderTab('saved')}
          {renderTab('profile')}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xl,
    backgroundColor: 'transparent',
  },
  floatShell: {
    height: FLOAT_HEIGHT,
    alignSelf: 'center',
    width: FLOAT_WIDTH,
    borderRadius: FLOAT_RADIUS,
    borderWidth: StyleSheet.hairlineWidth,
  },
  /** Just enough to clear Mapbox; avoid elevation 8+ gray wash. */
  androidLift: {
    elevation: 3,
  },
  iosShadow: {
    shadowColor: '#242820',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  floatRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: FLOAT_PAD_X,
    gap: TAB_GAP,
  },
  tab: {
    width: SLOT_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  tabIconWrap: {
    width: ACTIVE_SIZE,
    height: ACTIVE_SIZE,
    // Same capsule math as the outer pill (inset) so curves stay parallel.
    borderRadius: ACTIVE_RADIUS,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createSlot: {
    width: CREATE_SLOT_WIDTH,
    height: FLOAT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButton: {
    position: 'absolute',
    width: CREATE_SIZE,
    height: CREATE_SIZE,
    borderRadius: CREATE_SIZE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    zIndex: 2,
  },
  createLiftAndroid: {
    elevation: 4,
  },
});
