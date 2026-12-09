import { Tabs } from 'expo-router';
import React, { useMemo } from 'react';
import { GlassTabBar, type GlassTab } from '../../components/shell/GlassTabBar';
import { useFleetStore } from '../../store/useFleetStore';
import { useAppTheme } from '../../ui/theme/ThemeProvider';

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const { selectedSummary } = useFleetStore();

  const alertCount =
    (selectedSummary?.tireAlerts ?? 0) + (selectedSummary?.oilAlerts ?? 0);

  const tabs = useMemo<GlassTab[]>(
    () => [
      {
        name: 'index',
        label: 'Home',
        icon: 'view-grid-outline',
        activeIcon: 'view-grid',
      },
      {
        name: 'chassis',
        label: 'Manage',
        icon: 'cog-outline',
        activeIcon: 'cog',
        badge: alertCount > 0 ? alertCount : undefined,
      },
      {
        name: 'trips',
        label: 'Trips',
        icon: 'gas-station-outline',
        activeIcon: 'gas-station',
      },
      {
        name: 'insights',
        label: 'Insights',
        icon: 'chart-line',
        activeIcon: 'chart-line',
      },
    ],
    [alertCount]
  );

  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} tabs={tabs} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="chassis" options={{ title: 'Manage' }} />
      <Tabs.Screen name="trips" options={{ title: 'Trips' }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights' }} />
      <Tabs.Screen name="masters" options={{ href: null, title: 'Masters' }} />
      <Tabs.Screen name="settings" options={{ href: null, title: 'Master Settings' }} />
    </Tabs>
  );
}
