import { sync } from '../../api/fleetApi';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShell } from '../../store/useShell';
import { PressableScale } from '../../ui/components/primitives';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts } from '../../ui/theme/theme';

export function MenuButton() {
  const { colors } = useAppTheme();
  const { openDrawer } = useShell();

  return (
    <PressableScale
      onPress={openDrawer}
      scaleTo={0.91}
      accessibilityRole="button"
      accessibilityLabel="Open side menu"
      hitSlop={8}
      style={[
        styles.menuBtn,
        {
          backgroundColor: colors.surface,
          borderColor: colors.line,
        },
      ]}
    >
      <MaterialCommunityIcons name="menu" size={21} color={colors.ink} />
    </PressableScale>
  );
}

/**
 * Scrollable Borewise-style top row rendered inside ScrollView
 * so the header scrolls naturally off screen with content.
 */
export const ScrollHeader: React.FC<{
  caption: string;
  label: string;
}> = ({ caption, label }) => {
  const status = React.useSyncExternalStore(sync.subscribe, sync.status, sync.status);
  const insets = useSafeAreaInsets();
  const { colors, toggleScheme } = useAppTheme();

  return (
    <View style={[styles.row, { paddingTop: Math.max(4, insets.top * 0.25) }]}>
      <MenuButton />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.bold, fontSize: 19, color: colors.ink }}>Axle<Text style={{ fontFamily: fonts.medium }}>Pulse</Text></Text>
        <Text numberOfLines={1} style={{ fontFamily: fonts.medium, fontSize: 11, color: colors.inkMuted }}>{caption} · {label}</Text>
      </View>
      {!!status && <Text accessibilityRole="button" onPress={sync.retry}
        style={{ flexShrink: 1, padding: 8, fontSize: 12, color: colors.accent }}>{status}</Text>}
      <PressableScale accessibilityRole="button" accessibilityLabel="Switch theme" onPress={toggleScheme}
        style={[styles.menuBtn, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <MaterialCommunityIcons name="theme-light-dark" size={20} color={colors.ink} />
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  menuBtn: {
    width: 42,
    height: 42,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
