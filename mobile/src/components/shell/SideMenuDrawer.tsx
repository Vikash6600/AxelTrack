import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, usePathname } from 'expo-router';
import React, { useEffect } from 'react';
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../store/useAuth';
import { useFleetStore } from '../../store/useFleetStore';
import { useShell } from '../../store/useShell';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';

const DRAWER_W = Math.min(300, Math.round(Dimensions.get('window').width * 0.82));

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export const SideMenuDrawer: React.FC = () => {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { colors } = useAppTheme();
  const { status, isConfigured, email, membership, signOut, exitOfflineDemo } = useAuth();
  const { fleetSummaries } = useFleetStore();
  const {
    requestHome,
    drawerOpen,
    closeDrawer,
    managementSubTab,
    openManagement,
    masterSection,
    openMasterSection,
  } = useShell();

  const translateX = useSharedValue(-DRAWER_W - 24);
  const backdrop = useSharedValue(0);

  useEffect(() => {
    const timing = { duration: 240, easing: Easing.out(Easing.cubic) };
    translateX.value = withTiming(drawerOpen ? 0 : -DRAWER_W - 24, timing);
    backdrop.value = withTiming(drawerOpen ? 1 : 0, timing);
  }, [drawerOpen, translateX, backdrop]);

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdrop.value,
  }));

  const go = (route: '/' | '/overview' | '/insights' | '/trips' | '/settings') => {
    closeDrawer();
    if(route==='/')requestHome();
    router.navigate(route);
  };

  const tireAlerts = fleetSummaries.reduce((n, item) => n + item.tireAlerts, 0);
  const oilAlerts = fleetSummaries.reduce((n, item) => n + item.oilAlerts, 0);

  return (
    <View
      pointerEvents={drawerOpen ? 'auto' : 'none'}
      style={StyleSheet.absoluteFill}
    >
      {/* Dim backdrop */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: 'rgba(6, 15, 22, 0.46)' },
          backdropStyle,
        ]}
      >
        <Pressable style={{ flex: 1 }} onPress={closeDrawer} />
      </Animated.View>

      {/* Slide-out Drawer Surface */}
      <Animated.View
        style={[
          styles.panel,
          panelStyle,
          {
            width: DRAWER_W,
            paddingTop: insets.top + space.md,
            paddingBottom: insets.bottom + space.md,
            backgroundColor: colors.surface,
            borderRightColor: colors.line,
          },
        ]}
      >
        {/* Brand Header */}
        <View style={[styles.header, { borderBottomColor: colors.line }]}>
          <View style={styles.brandRow}>
            <View
              style={[styles.avatar, { backgroundColor: colors.accent }]}
            >
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 13,
                  color: colors.onAccent,
                }}
              >
                AP
              </Text>
            </View>
            <View>
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 15,
                  color: colors.ink,
                }}
              >
                AxlePulse
              </Text>
              <Text
                style={{
                  fontFamily: fonts.medium,
                  fontSize: 11,
                  color: colors.inkMuted,
                }}
              >
                Namakkal Fleet · Owner
              </Text>
            </View>
          </View>

          <Pressable
            onPress={closeDrawer}
            hitSlop={10}
            style={[
              styles.closeBtn,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.line,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="close"
              size={16}
              color={colors.inkMuted}
            />
          </Pressable>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: 14, gap: 18 }}
          showsVerticalScrollIndicator={false}
        >
          {/* OVERVIEW */}
          <Section label="Overview">
            <DrawerItem
              icon="view-grid-outline"
              label="Home"
              active={pathname === '/' || pathname === '/index'}
              onPress={() => go('/')}
            />
            <DrawerItem
              icon="view-list-outline"
              label="Detailed overview"
              active={pathname === '/overview'}
              onPress={() => go('/overview')}
            />
            <DrawerItem
              icon="chart-line"
              label="Insights"
              active={pathname === '/insights'}
              onPress={() => go('/insights')}
            />
          </Section>

          {/* QUICK NAVIGATION (Separate Tyre Management & Oil & Grease shortcuts) */}
          <Section label="Quick Navigation">
            <DrawerItem
              icon="tire"
              label="Tyre Management"
              accentText
              badge={tireAlerts > 0 ? tireAlerts : undefined}
              badgeTone="danger"
              active={pathname === '/chassis' && managementSubTab === 'tyre'}
              onPress={() => openManagement('tyre')}
            />
            <DrawerItem
              icon="oil"
              label="Oil & Grease"
              accentText
              badge={oilAlerts > 0 ? oilAlerts : undefined}
              badgeTone="warning"
              active={pathname === '/chassis' && managementSubTab === 'oil'}
              onPress={() => openManagement('oil')}
            />
            <DrawerItem
              icon="gas-station-outline"
              label="Trips & Diesel"
              active={pathname === '/trips'}
              onPress={() => go('/trips')}
            />
          </Section>

          {/* MASTERS */}
          <Section label="Masters">
            <DrawerItem
              icon="truck-outline"
              label="Lorries (10W–16W)"
              active={pathname === '/masters' && masterSection === 'lorries'}
              onPress={() => openMasterSection('lorries')}
            />
            <DrawerItem
              icon="map-marker-distance"
              label="Routes & km/L Goals"
              active={pathname === '/masters' && masterSection === 'routes'}
              onPress={() => openMasterSection('routes')}
            />
            <DrawerItem
              icon="account-group-outline"
              label="Drivers"
              active={pathname === '/masters' && masterSection === 'drivers'}
              onPress={() => openMasterSection('drivers')}
            />
            <DrawerItem
              icon="history"
              label="Tyre History Archive"
              active={pathname === '/masters' && masterSection === 'history'}
              onPress={() => openMasterSection('history')}
            />
          </Section>

          {/* APP */}
          <Section label="App">
            <DrawerItem
              icon="tune-variant"
              label="Master Settings"
              active={pathname === '/settings'}
              onPress={() => go('/settings')}
            />
          </Section>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: colors.line }]}>
          {status === 'signedIn' && membership ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{ fontFamily: fonts.bold, fontSize: 11, color: colors.ink }}
                >
                  {membership.orgName} ({membership.role})
                </Text>
                <Text
                  numberOfLines={1}
                  style={{ fontFamily: fonts.regular, fontSize: 10, color: colors.inkFaint }}
                >
                  {email ?? 'Connected to Supabase'}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  closeDrawer();
                  void signOut();
                }}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.line,
                  backgroundColor: colors.surfaceMuted,
                }}
              >
                <Text style={{ fontFamily: fonts.bold, fontSize: 11, color: colors.ink }}>
                  Sign Out
                </Text>
              </Pressable>
            </View>
          ) : isConfigured ? (
            <Pressable
              onPress={() => {
                closeDrawer();
                exitOfflineDemo();
              }}
              style={{
                paddingVertical: 8,
                borderRadius: 10,
                alignItems: 'center',
                backgroundColor: colors.accentSoft,
              }}
            >
              <Text style={{ fontFamily: fonts.bold, fontSize: 11, color: colors.accentStrong }}>
                Sign In to Supabase Cloud
              </Text>
            </Pressable>
          ) : (
            <Text
              style={{
                fontFamily: fonts.medium,
                fontSize: 11,
                color: colors.inkFaint,
                textAlign: 'center',
              }}
            >
              Owner Mode · Cyan Telemetry
            </Text>
          )}
        </View>
      </Animated.View>
    </View>
  );
};

const Section: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => {
  const { colors } = useAppTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text
        style={{
          fontFamily: fonts.bold,
          fontSize: 10,
          letterSpacing: 0.9,
          textTransform: 'uppercase',
          color: colors.inkFaint,
          paddingHorizontal: 10,
          marginBottom: 2,
        }}
      >
        {label}
      </Text>
      {children}
    </View>
  );
};

const DrawerItem: React.FC<{
  icon: IconName;
  label: string;
  active?: boolean;
  accentText?: boolean;
  badge?: number;
  badgeTone?: 'danger' | 'warning';
  onPress: () => void;
}> = ({
  icon,
  label,
  active = false,
  accentText = false,
  badge,
  badgeTone = 'danger',
  onPress,
}) => {
  const { colors } = useAppTheme();
  const textColor = active || accentText ? colors.accentStrong : colors.ink;
  const iconColor = active || accentText ? colors.accent : colors.inkMuted;

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.item,
        active && { backgroundColor: colors.accentSoft },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={19} color={iconColor} />
      <Text
        style={{
          flex: 1,
          fontFamily: active || accentText ? fonts.bold : fonts.semibold,
          fontSize: 13,
          color: textColor,
        }}
      >
        {label}
      </Text>
      {badge !== undefined && (
        <View
          style={{
            paddingHorizontal: 7,
            paddingVertical: 2,
            borderRadius: radius.pill,
            backgroundColor:
              badgeTone === 'danger' ? colors.absentSoft : colors.halfSoft,
          }}
        >
          <Text
            style={{
              fontFamily: fonts.bold,
              fontSize: 10,
              color: badgeTone === 'danger' ? colors.absent : colors.half,
            }}
          >
            {badge}
          </Text>
        </View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRightWidth: 1,
    paddingHorizontal: space.lg,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 8, height: 0 },
    elevation: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 12,
  },
  footer: {
    paddingTop: 10,
    borderTopWidth: 1,
  },
});
