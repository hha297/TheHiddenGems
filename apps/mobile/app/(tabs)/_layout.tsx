import { Tabs } from 'expo-router';
import { AppTabBar } from '@/components/navigation/AppTabBar';
import { useAppChrome } from '@/components/providers/AppProviders';

export default function TabsLayout() {
  const { colors } = useAppChrome();

  return (
    <Tabs
      tabBar={(props) => <AppTabBar {...(props as React.ComponentProps<typeof AppTabBar>)} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        // Float tab bar overlays the scene — kill default top hairline / elevation strip.
        tabBarStyle: {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          borderTopColor: 'transparent',
          elevation: 0,
          shadowOpacity: 0,
          shadowColor: 'transparent',
        },
        tabBarBackground: () => null,
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="feed" />
      <Tabs.Screen name="saved" />
      <Tabs.Screen name="profile" />
      {/* Replaced by Feed — keep file for any stale links. */}
      <Tabs.Screen name="discover" options={{ href: null }} />
    </Tabs>
  );
}
