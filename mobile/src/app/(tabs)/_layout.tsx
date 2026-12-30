import { Tabs } from 'expo-router';
import React, { useMemo } from 'react';
import { GlassTabBar, type GlassTab } from '../../components/shell/GlassTabBar';
import { useFleetStore } from '../../store/useFleetStore';
import { useAppTheme } from '../../ui/theme/ThemeProvider';

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const { fleetSummaries } = useFleetStore();

  const alertCount =
    fleetSummaries.reduce((n, item) => n + item.tireAlerts + item.oilAlerts, 0);

  const tabs = useMemo<GlassTab[]>(
    () => [
      {
        name: 'index',
        label: 'Home',
        icon: 'home-outline',
        activeIcon: 'view-grid',
      },
      {
        name: 'chassis',
        label: 'Manage',
        icon: 'tune-variant',
        activeIcon: 'cog',
        badge: alertCount > 0 ? alertCount : undefined,
      },
      {
        name: 'trips',
        label: 'Trips',
        icon: 'routes',
        activeIcon: 'gas-station',
      },
      {
        name: 'insights',
        label: 'Insights',
        icon: 'chart-bar',
        activeIcon: 'chart-line',
      },
    ],
    [alertCount]
  );

  return (
    <Tabs
      tabBar={(props) => props.state.routes[props.state.index].name === 'index' ? null : <GlassTabBar {...props} tabs={tabs} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="chassis" options={{ title: 'Manage' }} />
      <Tabs.Screen name="trips" options={{ title: 'Trips' }} />
      <Tabs.Screen name="insights" options={{ title: 'Insights' }} />
      <Tabs.Screen name="overview" options={{ title: 'Detailed overview', href: null }} />
      <Tabs.Screen name="masters" options={{ title: 'Masters' }} />
      <Tabs.Screen name="settings" options={{ title: 'Master Settings' }} />
    </Tabs>
  );
}
