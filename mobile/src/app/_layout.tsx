import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QuickOilModal } from '../components/modals/QuickOilModal';
import { TireReplacementModal } from '../components/modals/TireReplacementModal';
import { TripDetailModal } from '../components/modals/TripDetailModal';
import { VehicleConfigModal } from '../components/modals/VehicleConfigModal';
import { AuthGate } from '../components/auth/AuthGate';
import { SideMenuDrawer } from '../components/shell/SideMenuDrawer';
import { AuthProvider } from '../store/useAuth';
import { FleetProvider } from '../store/useFleetStore';
import { ModalsProvider, useModals } from '../store/useModals';
import { ShellProvider } from '../store/useShell';
import { ThemeProvider, useAppTheme } from '../ui/theme/ThemeProvider';

function RootAppShell() {
  const { quickTripOpen, tripDetail, quickOilOpen, replaceState, vehicleModalMode } = useModals();
  const { colors, scheme } = useAppTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
      </Stack>

      <SideMenuDrawer />
      {quickOilOpen && <QuickOilModal />}
      {replaceState && <TireReplacementModal />}
      {(quickTripOpen || tripDetail) && <TripDetailModal />}
      {vehicleModalMode && <VehicleConfigModal />}
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: '#F1F7FA' }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <AuthGate>
              <FleetProvider>
                <ShellProvider>
                  <ModalsProvider>
                    <RootAppShell />
                  </ModalsProvider>
                </ShellProvider>
              </FleetProvider>
            </AuthGate>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
