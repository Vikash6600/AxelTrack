import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useModals } from '../../store/useModals';
import { useAppTheme } from '../theme/ThemeProvider';
import { fonts, radius } from '../theme/theme';

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  secondary?: boolean;
}

export function ActionButton({ label, icon, onPress, secondary }: ActionButtonProps) {
  const { colors } = useAppTheme();
  const color = secondary ? colors.ink : colors.onAccent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: secondary ? colors.surface : colors.accent,
          borderColor: secondary ? colors.line : colors.accent,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      {icon && <MaterialCommunityIcons name={icon} size={18} color={color} />}
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function LogTripButton() {
  const { openQuickTrip } = useModals();
  return <ActionButton label="Log trip" icon="plus" onPress={openQuickTrip} />;
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: radius.pill,
  },
  label: { flexShrink: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 14 },
});
