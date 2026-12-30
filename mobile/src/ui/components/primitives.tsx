import { isApiConfigured } from '../../api/fleetApi';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useEffect } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFleetStore } from '../../store/useFleetStore';
import { useAppTheme } from '../theme/ThemeProvider';
import { radius, space } from '../theme/theme';
import { getWheelConfigMeta } from '../../utils/axleLayouts';
import { formatKm } from '../../utils/format';

export const Card: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}> = ({ children, style, padded = true }) => {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.line,
          padding: padded ? space.lg : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

export const Divider: React.FC<{ style?: StyleProp<ViewStyle> }> = ({
  style,
}) => {
  const { colors } = useAppTheme();
  return (
    <View
      style={[{ height: 1, backgroundColor: colors.line }, style]}
    />
  );
};

export const PressableScale: React.FC<
  PressableProps & { scaleTo?: number; style?: StyleProp<ViewStyle> }
> = ({ children, scaleTo = 0.96, style, onPressIn, onPressOut, ...rest }) => {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[animStyle, style]}>
      <Pressable
        {...rest}
        onPressIn={(e) => {
          scale.set(withSpring(scaleTo, { damping: 20, stiffness: 360 }));
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          scale.set(withSpring(1, { damping: 20, stiffness: 360 }));
          onPressOut?.(e);
        }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};

export const AnimatedBar: React.FC<{
  progress: number;
  color: string;
  height?: number;
}> = ({ progress, color, height = 8 }) => {
  const { colors } = useAppTheme();
  const clamped = Math.min(1, Math.max(0, progress));
  const widthPct = useSharedValue(clamped);

  useEffect(() => {
    widthPct.value = withTiming(clamped, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, widthPct]);

  const barStyle = useAnimatedStyle(() => ({
    width: `${Math.round(widthPct.value * 1000) / 10}%`,
  }));

  return (
    <View
      style={{
        height,
        borderRadius: radius.pill,
        backgroundColor: colors.surfaceMuted,
        overflow: 'hidden',
        width: '100%',
      }}
    >
      <Animated.View
        style={[
          {
            height: '100%',
            borderRadius: radius.pill,
            backgroundColor: color,
          },
          barStyle,
        ]}
      />
    </View>
  );
};

export const AppTopBar: React.FC<{
  onOpenVehicleConfig: () => void;
}> = ({ onOpenVehicleConfig }) => {
  const insets = useSafeAreaInsets();
  const { colors, scheme, toggleScheme, type } = useAppTheme();
  const { selectedVehicle, selectedSummary, resetDemoData } = useFleetStore();
  const meta = selectedVehicle ? getWheelConfigMeta(selectedVehicle.wheel_config) : null;
  const totalAlerts = selectedSummary?.totalAlerts ?? 0;

  return (
    <View
      style={[
        styles.topBar,
        {
          paddingTop: insets.top + 8,
          backgroundColor: colors.tabBar,
          borderBottomColor: colors.line,
        },
      ]}
    >
      <View style={styles.topLeft}>
        <View
          style={[
            styles.logoBox,
            { backgroundColor: colors.accentSoft, borderColor: colors.line },
          ]}
        >
          <MaterialCommunityIcons
            name="truck-outline"
            size={18}
            color={colors.accent}
          />
        </View>
        <View>
          <Text style={[type.subtitle, { fontSize: 14, lineHeight: 16 }]}>
            AXLEPULSE
          </Text>
          <Text style={[type.caption, { fontSize: 10 }]}>
            {selectedVehicle ? formatKm(selectedVehicle.current_odometer) : 'No Lorries'}
          </Text>
        </View>
      </View>

      <View style={styles.topRight}>
        <Pressable
          onPress={onOpenVehicleConfig}
          style={[
            styles.pillBtn,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.line,
            },
          ]}
        >
          <Text
            style={[
              type.number,
              { fontSize: 11, color: colors.ink },
            ]}
          >
            {selectedVehicle?.reg_number ?? 'Add Lorry'}
          </Text>
          {meta && (
            <View
              style={[
                styles.badgePill,
                { backgroundColor: colors.accentSoft },
              ]}
            >
              <Text
                style={[
                  type.caption,
                  { fontSize: 10, color: colors.accentStrong, fontWeight: '700' },
                ]}
              >
                {meta.badge}
              </Text>
            </View>
          )}
        </Pressable>

        {totalAlerts > 0 && (
          <View
            style={[
              styles.alertChip,
              { backgroundColor: colors.halfSoft },
            ]}
          >
            <Text
              style={[
                type.caption,
                { color: colors.half, fontWeight: '700', fontSize: 10 },
              ]}
            >
              {totalAlerts} Due
            </Text>
          </View>
        )}

        <Pressable
          onPress={toggleScheme}
          style={[
            styles.iconCircle,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.line,
            },
          ]}
          accessibilityLabel="Toggle dark or light theme"
        >
          <MaterialCommunityIcons
            name={scheme === 'dark' ? 'weather-sunny' : 'weather-night'}
            size={16}
            color={scheme === 'dark' ? colors.half : colors.accent}
          />
        </Pressable>

        {!isApiConfigured() && <Pressable
          onPress={resetDemoData}
          style={[
            styles.iconCircle,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.line,
            },
          ]}
          accessibilityLabel="Reset demo fleet"
        >
          <MaterialCommunityIcons
            name="refresh"
            size={15}
            color={colors.inkMuted}
          />
        </Pressable>}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badgePill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.pill,
  },
  alertChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
