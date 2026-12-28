// Floating Apple Music–style GlassTabBar adapted directly from Borewise.
// Touch and drag along the capsule or tap any tab for a critically damped spring glide.

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useEffect, useMemo } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useShell } from '../../store/useShell';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, space } from '../../ui/theme/theme';

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export interface GlassTab {
  name: string;
  label: string;
  icon: IconName;
  activeIcon: IconName;
  badge?: number;
}

const BAR_HEIGHT = 64;
const INSET = 5;
const LENS_BLEED = 3;
const LENS_RADIUS = 22;
const EASE = Easing.bezier(0.2, 0, 0, 1);
const GLIDE = { duration: 420, dampingRatio: 1, overshootClamping: true } as const;

export function GlassTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
  tabs,
}: BottomTabBarProps & { tabs: GlassTab[] }) {
  const { colors } = useAppTheme();

  const {requestHome}=useShell();
  const visible = useMemo(
    () =>
      tabs
        .map((t) => ({
          tab: t,
          route: state.routes.find((r) => r.name === t.name),
        }))
        .filter((v) => v.route),
    [tabs, state.routes]
  );

  const count = visible.length;
  const focusedName = state.routes[state.index]?.name;
  const focusedIdx = Math.max(
    0,
    visible.findIndex((v) => v.tab.name === focusedName)
  );

  const tabW = useSharedValue(0);
  const x = useSharedValue(0);
  const lift = useSharedValue(0);
  const dragging = useSharedValue(false);
  const hover = useSharedValue(focusedIdx);
  const target = useSharedValue(focusedIdx);

  useEffect(() => {
    if (dragging.value || tabW.value <= 0 || target.value === focusedIdx) return;
    target.set(focusedIdx);
    x.set(withSpring(focusedIdx * tabW.value, GLIDE));
  }, [focusedIdx, x, tabW, dragging, target]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = (e.nativeEvent.layout.width - INSET * 2) / Math.max(1, count);
    tabW.set(w);
    x.set(focusedIdx * w);
  };

  const open = React.useCallback((idx: number) => {
    const route = visible[idx]?.route;
    if (!route) return;
    const isFocused = route.name === focusedName;
    const event = emitter.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!isFocused && !event.defaultPrevented) {
      if(route.name==='index')requestHome();
      navigateToTab(route.key);
    }
  }, [visible, focusedName, emitter, navigateToTab, requestHome]);

  const gesture = useMemo(() => {
    const slotAt = (px: number) => {
      'worklet';
      const w = tabW.value;
      if (w <= 0) return 0;
      return Math.min(count - 1, Math.max(0, Math.round(px / w)));
    };

    const pan = Gesture.Pan()
      .activeOffsetX([-6, 6])
      .failOffsetY([-24, 24])
      .onStart((e) => {
        dragging.set(true);
        hover.set(slotAt(x.value));
        lift.set(withTiming(1, { duration: 150, easing: EASE }));
        x.set(
          withTiming(
            Math.min(
              (count - 1) * tabW.value,
              Math.max(0, e.x - INSET - tabW.value / 2)
            ),
            { duration: 110, easing: EASE }
          )
        );
      })
      .onUpdate((e) => {
        const w = tabW.value;
        const px = Math.min((count - 1) * w, Math.max(0, e.x - INSET - w / 2));
        x.set(px);
        const slot = slotAt(px);
        if (slot !== hover.value) hover.set(slot);
      })
      .onFinalize(() => {
        if (!dragging.value) return;
        dragging.set(false);
        const slot = slotAt(x.value);
        target.set(slot);
        x.set(withSpring(slot * tabW.value, GLIDE));
        lift.set(withTiming(0, { duration: 240, easing: EASE }));
        scheduleOnRN(open, slot);
      });

    const tap = Gesture.Tap()
      .maxDuration(400)
      .onEnd((e) => {
        const w = tabW.value;
        if (w <= 0) return;
        const slot = Math.min(
          count - 1,
          Math.max(0, Math.floor((e.x - INSET) / w))
        );
        target.set(slot);
        x.set(withSpring(slot * w, GLIDE));
        scheduleOnRN(open, slot);
      });

    return Gesture.Race(pan, tap);
  }, [count, dragging, hover, lift, open, tabW, target, x]);

  const lensStyle = useAnimatedStyle(() => ({
    width: Math.max(0, tabW.value + LENS_BLEED * 2),
    transform: [
      { translateX: x.value - LENS_BLEED },
      { scale: interpolate(lift.value, [0, 1], [1, 1.04]) },
    ],
  }));

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: Math.max(insets.bottom, space.sm) + 4,
        alignItems: 'center',
        paddingHorizontal: 12,
      }}
    >
      <GestureDetector gesture={gesture}>
        <View
          onLayout={onLayout}
          style={{
            width: '100%',
            maxWidth: 520,
            height: BAR_HEIGHT,
            borderRadius: 999,
            backgroundColor: colors.tabBar,
            borderWidth: 1,
            borderColor: colors.tabBarEdge,
            flexDirection: 'row',
            padding: INSET,
            shadowColor: colors.shadow,
            shadowOpacity: 0.35,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 10 },
            elevation: 14,
          }}
        >
          {/* Sliding Liquid Glass Lens */}
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                top: INSET,
                bottom: INSET,
                left: INSET,
                borderRadius: LENS_RADIUS,
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: colors.glassEdge,
              },
              lensStyle,
            ]}
          >
            <LinearGradient
              colors={[colors.glassShine, colors.glassFill]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={{ flex: 1 }}
            />
          </Animated.View>

          {visible.map((item, idx) => (
            <TabSlot
              key={item.tab.name}
              tab={item.tab}
              idx={idx}
              focusedIdx={focusedIdx}
              hover={hover}
              dragging={dragging}
            />
          ))}
        </View>
      </GestureDetector>
    </View>
  );
}

const TabSlot = memo(function TabSlot({
  tab,
  idx,
  focusedIdx,
  hover,
  dragging,
}: {
  tab: GlassTab;
  idx: number;
  focusedIdx: number;
  hover: SharedValue<number>;
  dragging: SharedValue<boolean>;
}) {
  const { colors } = useAppTheme();
  const isFocused = idx === focusedIdx;

  const slotAnim = useAnimatedStyle(() => {
    const active = dragging.value ? hover.value === idx : isFocused;
    return {
      transform: [{ scale: withSpring(active ? 1.06 : 1, { damping: 20, stiffness: 320 }) }],
    };
  });

  return (
    <Animated.View
      style={[
        {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
        },
        slotAnim,
      ]}
    >
      <View style={{ position: 'relative' }}>
        <MaterialCommunityIcons
          name={isFocused ? tab.activeIcon : tab.icon}
          size={21}
          color={isFocused ? colors.accentStrong : colors.inkMuted}
        />
        {tab.badge !== undefined && tab.badge > 0 && (
          <View
            style={{
              position: 'absolute',
              top: -4,
              right: -9,
              minWidth: 16,
              height: 16,
              paddingHorizontal: 3,
              borderRadius: 8,
              backgroundColor: colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: fonts.bold,
                fontSize: 9,
                color: colors.onAccent,
              }}
            >
              {tab.badge}
            </Text>
          </View>
        )}
      </View>
      <Text
        numberOfLines={1}
        style={{
          fontFamily: isFocused ? fonts.semibold : fonts.medium,
          fontSize: 10,
          marginTop: 2,
          color: isFocused ? colors.accentStrong : colors.inkMuted,
        }}
      >
        {tab.label}
      </Text>
    </Animated.View>
  );
});
