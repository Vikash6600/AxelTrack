import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { HealthStatus, TirePosition, Vehicle } from '../../types/fleet';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { radius } from '../../ui/theme/theme';
import {
  buildChassisGeometry,
  type ChassisGeometry,
} from '../../utils/axleLayouts';
import { formatKm } from '../../utils/format';
import { computeTireTelemetry } from '../../utils/telemetry';

interface LorryChassisBayProps {
  vehicle: Vehicle;
  tires: TirePosition[];
  selectedTireIds: Set<string>;
  pairMode: boolean;
  onTogglePairMode: (pairMode: boolean) => void;
  onSelectTire: (tire: TirePosition) => void;
  onClearSelection: () => void;
}

const HEALTH_STROKE: Record<HealthStatus, string> = {
  healthy: '#10B981',
  warning: '#F59E0B',
  critical: '#EF4444',
};

const CAM_TIMING = {
  duration: 190,
  easing: Easing.out(Easing.cubic),
};

/**
 * Memoized static truck structure & blueprint grid.
 * Never re-renders when tapping tires!
 */
const StaticChassisLayer = React.memo<{
  geom: ChassisGeometry;
  bayGridColor: string;
  surfaceMuted: string;
  ink: string;
  inkMuted: string;
  accent: string;
  onClearSelection: () => void;
}>(({ geom, bayGridColor, surfaceMuted, ink, inkMuted, accent, onClearSelection }) => {
  const cx = geom.centerX;

  const crossMemberYs = useMemo(() => {
    const arr: number[] = [];
    for (let y = geom.railStartY + 24; y < geom.railEndY - 12; y += 44) {
      arr.push(y);
    }
    return arr;
  }, [geom.railStartY, geom.railEndY]);

  const gridXs = [40, 80, 120, 160, 200, 240, 280, 320, 360, 400];
  const gridYs = useMemo(() => {
    const arr: number[] = [];
    for (let gy = 40; gy < geom.viewBoxHeight; gy += 40) arr.push(gy);
    return arr;
  }, [geom.viewBoxHeight]);

  return (
    <G>
      {/* Background tap catcher directly inside SVG on native */}
      <Rect
        x={0}
        y={0}
        width={geom.viewBoxWidth}
        height={geom.viewBoxHeight}
        fill="transparent"
        {...(Platform.OS === 'web' ? {} : { onPress: onClearSelection })}
      />

      {/* Blueprint grid */}
      {gridXs.map((gx) => (
        <Line
          key={`gx-${gx}`}
          x1={gx}
          y1={0}
          x2={gx}
          y2={geom.viewBoxHeight}
          stroke={bayGridColor}
          strokeWidth={0.8}
        />
      ))}
      {gridYs.map((gy) => (
        <Line
          key={`gy-${gy}`}
          x1={0}
          y1={gy}
          x2={geom.viewBoxWidth}
          y2={gy}
          stroke={bayGridColor}
          strokeWidth={0.8}
        />
      ))}

      {/* Ladder frame rails */}
      <Rect
        x={cx - 38}
        y={geom.railStartY}
        width={9}
        height={geom.railEndY - geom.railStartY}
        rx={2}
        fill="#64748B"
      />
      <Rect
        x={cx + 29}
        y={geom.railStartY}
        width={9}
        height={geom.railEndY - geom.railStartY}
        rx={2}
        fill="#64748B"
      />

      {crossMemberYs.map((cy) => (
        <Rect
          key={cy}
          x={cx - 30}
          y={cy}
          width={60}
          height={5}
          rx={1}
          fill="#475569"
        />
      ))}

      {/* Driveshaft */}
      <Line
        x1={cx}
        y1={geom.driveshaftStartY}
        x2={cx}
        y2={geom.driveshaftEndY}
        stroke="#475569"
        strokeWidth={5}
        strokeLinecap="round"
      />

      {/* Diesel Tank */}
      <Rect
        x={cx - 66}
        y={geom.fuelTankY}
        width={24}
        height={46}
        rx={6}
        fill={surfaceMuted}
        stroke="#64748B"
        strokeWidth={1.1}
      />
      <SvgText
        x={cx - 54}
        y={geom.fuelTankY + 26}
        textAnchor="middle"
        fontSize={5.5}
        fontWeight="700"
        fill={ink}
      >
        DIESEL
      </SvgText>

      {/* 24V Battery Box */}
      <Rect
        x={cx + 42}
        y={geom.batteryBoxY}
        width={23}
        height={30}
        rx={3}
        fill="#1E293B"
        stroke="#475569"
        strokeWidth={1}
      />
      <SvgText
        x={cx + 53.5}
        y={geom.batteryBoxY + 17}
        textAnchor="middle"
        fontSize={6}
        fontWeight="700"
        fill={accent}
      >
        24V
      </SvgText>

      {/* Rear Bumper & Tail Lamps */}
      <Rect
        x={cx - 72}
        y={geom.railEndY - 2}
        width={144}
        height={11}
        rx={3}
        fill="#1E293B"
      />
      <Rect x={cx - 67} y={geom.railEndY + 0.5} width={16} height={5.5} rx={1.5} fill="#EF4444" />
      <Rect x={cx + 51} y={geom.railEndY + 0.5} width={16} height={5.5} rx={1.5} fill="#EF4444" />

      {/* Axle beams & differential hubs */}
      {geom.axles.map((axle) => {
        const beamL = axle.isDual ? cx - 96 : cx - 72;
        const beamR = axle.isDual ? cx + 96 : cx + 72;
        return (
          <G key={`beam-${axle.axle_id}`}>
            <Rect
              x={beamL}
              y={axle.y - 3.5}
              width={beamR - beamL}
              height={7}
              rx={3}
              fill="#475569"
            />
            {axle.kind === 'drive' && (
              <G>
                <Circle cx={cx} cy={axle.y} r={13} fill="#334155" />
                <Circle cx={cx} cy={axle.y} r={4} fill={accent} />
              </G>
            )}
            <SvgText
              x={cx}
              y={axle.y + (axle.kind === 'drive' ? 22 : 16)}
              textAnchor="middle"
              fontSize={7.5}
              fontWeight="700"
              fill={inkMuted}
            >
              {axle.shortLabel}
            </SvgText>
          </G>
        );
      })}
    </G>
  );
});

const StaticCabinLayer = React.memo<{
  geom: ChassisGeometry;
  regNumber: string;
  surface: string;
  line: string;
  ink: string;
  accent: string;
}>(({ geom, regNumber, surface, line, ink, accent }) => {
  const cx = geom.centerX;
  return (
    <G pointerEvents="none">
      <Rect x={cx - 86} y={50} width={7} height={22} rx={2.5} fill="#0F172A" stroke={accent} strokeWidth={0.9} />
      <Rect x={cx + 79} y={50} width={7} height={22} rx={2.5} fill="#0F172A" stroke={accent} strokeWidth={0.9} />
      <Path
        d={`M ${cx - 56} ${geom.cabinTopY + 12} Q ${cx - 56} ${geom.cabinTopY} ${cx - 38} ${geom.cabinTopY} L ${cx + 38} ${geom.cabinTopY} Q ${cx + 56} ${geom.cabinTopY} ${cx + 56} ${geom.cabinTopY + 12} L ${cx + 62} ${geom.cabinTopY + geom.cabinHeight - 10} Q ${cx + 62} ${geom.cabinTopY + geom.cabinHeight} ${cx + 50} ${geom.cabinTopY + geom.cabinHeight} L ${cx - 50} ${geom.cabinTopY + geom.cabinHeight} Q ${cx - 62} ${geom.cabinTopY + geom.cabinHeight} ${cx - 62} ${geom.cabinTopY + geom.cabinHeight - 10} Z`}
        fill="url(#cabinGrad)"
        stroke={accent}
        strokeWidth={1.6}
        fillOpacity={0.95}
      />
      <Path
        d={`M ${cx - 48} ${geom.cabinTopY + 16} Q ${cx} ${geom.cabinTopY + 8} ${cx + 48} ${geom.cabinTopY + 16} L ${cx + 44} ${geom.cabinTopY + 38} Q ${cx} ${geom.cabinTopY + 32} ${cx - 44} ${geom.cabinTopY + 38} Z`}
        fill="#0D2231"
        stroke={accent}
        strokeWidth={0.9}
      />
      <Rect
        x={cx - 34}
        y={geom.cabinTopY + 48}
        width={68}
        height={38}
        rx={7}
        fill={surface}
        stroke={line}
        strokeWidth={1}
      />
      <SvgText
        x={cx}
        y={geom.cabinTopY + 71}
        textAnchor="middle"
        fontSize={7.5}
        fontWeight="700"
        fill={ink}
      >
        {regNumber}
      </SvgText>
    </G>
  );
});

const TireSlotItem = React.memo<{
  tire: TirePosition;
  x: number;
  y: number;
  w: number;
  h: number;
  kmRun: number;
  health: HealthStatus;
  isSel: boolean;
  dimmed: boolean;
  isLeader: boolean;
  badge?: string;
  accent: string;
  accentStrong: string;
  inkMuted: string;
  onSelect: (tire: TirePosition) => void;
}>(
  ({
    tire,
    x,
    y,
    w,
    h,
    kmRun,
    health,
    isSel,
    dimmed,
    isLeader,
    badge,
    accent,
    accentStrong,
    inkMuted,
    onSelect,
  }) => {
    const stroke = HEALTH_STROKE[health];
    const isLeft = tire.side === 'L';
    const isOuterDual = tire.sub_position === 'outer';
    const pillW = 96;
    const pillX = isOuterDual
      ? Math.max(30, Math.min(390 - pillW, isLeft ? x - 10 : x - pillW + 10))
      : isLeft
      ? Math.max(30, x - w / 2 - 14 - pillW)
      : Math.min(390 - pillW, x + w / 2 + 14);
    const pillY = isOuterDual ? y - h / 2 - 44 : y - 24;

    return (
      <G
        opacity={dimmed ? 0.3 : 1}
        {...(Platform.OS === 'web' ? {} : { onPress: () => onSelect(tire) })}
      >
        {/* Invisible expanded tap target so fingers tap reliably without lag */}
        <Rect
          x={x - w / 2 - 6}
          y={y - h / 2 - 6}
          width={w + 12}
          height={h + 12}
          fill="transparent"
        />

        {isSel && (
          <>
            <Ellipse
              cx={x}
              cy={y}
              rx={w * 1.1}
              ry={h * 0.85}
              fill="url(#spotGrad)"
            />
            <Rect
              x={x - w / 2 - 6}
              y={y - h / 2 - 6}
              width={w + 12}
              height={h + 12}
              rx={9}
              fill="none"
              stroke={accent}
              strokeWidth={1.8}
              opacity={0.65}
            />
          </>
        )}

        {/* Tire body */}
        <Rect
          x={x - w / 2}
          y={y - h / 2}
          width={w}
          height={h}
          rx={5}
          fill="#111C24"
          stroke={isSel ? accent : stroke}
          strokeWidth={isSel ? 2.4 : 1.8}
        />

        {/* Tread grooves */}
        <Line x1={x - w / 2 + 3} y1={y - 14} x2={x + w / 2 - 3} y2={y - 12} stroke="rgba(255,255,255,0.22)" strokeWidth={1.3} />
        <Line x1={x - w / 2 + 3} y1={y - 5} x2={x + w / 2 - 3} y2={y - 3} stroke="rgba(255,255,255,0.22)" strokeWidth={1.3} />
        <Line x1={x - w / 2 + 3} y1={y + 4} x2={x + w / 2 - 3} y2={y + 6} stroke="rgba(255,255,255,0.22)" strokeWidth={1.3} />
        <Line x1={x - w / 2 + 3} y1={y + 13} x2={x + w / 2 - 3} y2={y + 15} stroke="rgba(255,255,255,0.22)" strokeWidth={1.3} />

        {/* Wear bar */}
        <Rect
          x={x - w / 2 + 3}
          y={y + h / 2 - 5}
          width={w - 6}
          height={2.5}
          rx={1.2}
          fill={stroke}
        />

        {isSel && (
          <Line
            x1={x - w / 2 + 2}
            x2={x + w / 2 - 2}
            y1={y}
            y2={y}
            stroke={accentStrong}
            strokeWidth={2}
          />
        )}

        {badge && (
          <SvgText
            x={x}
            y={y - h / 2 - 4}
            textAnchor="middle"
            fontSize={7.5}
            fontWeight="700"
            fill={inkMuted}
          >
            {badge}
          </SvgText>
        )}

        {isSel && isLeader && (
          <G>
            <Rect
              x={pillX}
              y={pillY}
              width={pillW}
              height={26}
              rx={7}
              fill="#0B1922"
              stroke={accent}
              strokeWidth={1.2}
            />
            <SvgText
              x={pillX + 8}
              y={pillY + 10.5}
              fontSize={7}
              fontWeight="700"
              fill="#7DD3FC"
            >
              {tire.tire_type.toUpperCase()}
            </SvgText>
            <SvgText
              x={pillX + 8}
              y={pillY + 21.5}
              fontSize={8.5}
              fontWeight="700"
              fill="#FFFFFF"
            >
              {formatKm(kmRun)}
            </SvgText>
          </G>
        )}
      </G>
    );
  }
);

const LorryChassisBayComponent: React.FC<LorryChassisBayProps> = ({
  vehicle,
  tires,
  selectedTireIds,
  pairMode,
  onTogglePairMode,
  onSelectTire,
  onClearSelection,
}) => {
  const { colors, type } = useAppTheme();
  const [cameraFocus, setCameraFocus] = useState(true);
  const [autoScan, setAutoScan] = useState(false);

  const geom = useMemo(
    () => buildChassisGeometry(vehicle.wheel_config),
    [vehicle.wheel_config]
  );

  const tiresByAxle = useMemo(() => {
    const map = new Map<string, TirePosition[]>();
    for (const t of tires) {
      const list = map.get(t.axle_id) ?? [];
      list.push(t);
      map.set(t.axle_id, list);
    }
    return map;
  }, [tires]);

  const tireTelemetryMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeTireTelemetry>>();
    for (const t of tires) {
      map.set(t.id, computeTireTelemetry(t, vehicle.current_odometer));
    }
    return map;
  }, [tires, vehicle.current_odometer]);

  const scanTargets = useMemo(() => {
    const list: TirePosition[] = [];
    for (const axle of geom.axles) {
      for (const side of ['L', 'R'] as const) {
        const match = tires.find(
          (t) =>
            t.axle_id === axle.axle_id &&
            t.side === side &&
            (t.sub_position === 'outer' || t.sub_position === 'single')
        );
        if (match) list.push(match);
      }
    }
    return list;
  }, [geom.axles, tires]);

  useEffect(() => {
    if (!autoScan || scanTargets.length === 0) return;
    let idx = scanTargets.findIndex((t) => selectedTireIds.has(t.id));
    if (idx === -1) {
      onSelectTire(scanTargets[0]);
      idx = 0;
    }
    const timer = setInterval(() => {
      idx = (idx + 1) % scanTargets.length;
      onSelectTire(scanTargets[idx]);
    }, 2600);
    return () => clearInterval(timer);
  }, [autoScan, scanTargets, selectedTireIds, onSelectTire]);

  const handleTireTap = useCallback(
    (tire: TirePosition) => {
      if (autoScan) setAutoScan(false);
      onSelectTire(tire);
    },
    [autoScan, onSelectTire]
  );

  // Fast GPU-composited Reanimated camera pan & zoom
  const camScale = useSharedValue(1);
  const camX = useSharedValue(0);
  const camY = useSharedValue(0);

  useEffect(() => {
    if (!cameraFocus || selectedTireIds.size === 0) {
      camScale.value = withTiming(1, CAM_TIMING);
      camX.value = withTiming(0, CAM_TIMING);
      camY.value = withTiming(0, CAM_TIMING);
      return;
    }

    const first = tires.find((t) => selectedTireIds.has(t.id));
    const axle = first
      ? geom.axles.find((a) => a.axle_id === first.axle_id)
      : undefined;
    if (!first || !axle) return;

    const normY = axle.y / geom.viewBoxHeight - 0.5;
    const normX = first.side === 'L' ? -0.1 : 0.1;
    camScale.value = withTiming(1.24, CAM_TIMING);
    camX.value = withTiming(-normX * 105, CAM_TIMING);
    camY.value = withTiming(-normY * 185, CAM_TIMING);
  }, [cameraFocus, selectedTireIds, tires, geom.axles, geom.viewBoxHeight, camScale, camX, camY]);

  const camStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: camX.value },
      { translateY: camY.value },
      { scale: camScale.value },
    ],
  }));

  const hasSelection = selectedTireIds.size > 0;
  const cx = geom.centerX;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.line },
      ]}
    >
      {/* Top Controls */}
      <View
        style={[
          styles.toolbar,
          { backgroundColor: colors.surface, borderBottomColor: colors.line },
        ]}
      >
        <View
          style={[
            styles.segWrap,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
          ]}
        >
          <Pressable
            onPress={() => onTogglePairMode(true)}
            style={[
              styles.segBtn,
              pairMode && { backgroundColor: colors.accent },
            ]}
          >
            <Text
              style={[
                type.caption,
                {
                  color: pairMode ? colors.onAccent : colors.inkMuted,
                  fontWeight: '700',
                },
              ]}
            >
              Pair Mode
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onTogglePairMode(false)}
            style={[
              styles.segBtn,
              !pairMode && { backgroundColor: colors.accent },
            ]}
          >
            <Text
              style={[
                type.caption,
                {
                  color: !pairMode ? colors.onAccent : colors.inkMuted,
                  fontWeight: '700',
                },
              ]}
            >
              Single
            </Text>
          </Pressable>
        </View>

        <View style={styles.toolbarRight}>
          <Pressable
            onPress={() => setCameraFocus((f) => !f)}
            style={[
              styles.ctrlBtn,
              {
                backgroundColor: cameraFocus
                  ? colors.accentSoft
                  : colors.surfaceMuted,
                borderColor: cameraFocus ? colors.accent : colors.line,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="crosshairs-gps"
              size={14}
              color={cameraFocus ? colors.accentStrong : colors.inkMuted}
            />
            <Text
              style={[
                type.caption,
                {
                  color: cameraFocus ? colors.accentStrong : colors.inkMuted,
                  fontWeight: '700',
                },
              ]}
            >
              {cameraFocus ? 'Focus' : 'Off'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setAutoScan(false);
              onClearSelection();
            }}
            style={[
              styles.ctrlBtn,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
            ]}
          >
            <MaterialCommunityIcons
              name="fit-to-screen-outline"
              size={14}
              color={colors.inkMuted}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              if (!autoScan) setCameraFocus(true);
              setAutoScan((s) => !s);
            }}
            style={[
              styles.ctrlBtn,
              {
                backgroundColor: autoScan ? colors.accent : colors.accentSoft,
                borderColor: colors.line,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={autoScan ? 'pause' : 'play'}
              size={14}
              color={autoScan ? colors.onAccent : colors.accentStrong}
            />
            <Text
              style={[
                type.caption,
                {
                  color: autoScan ? colors.onAccent : colors.accentStrong,
                  fontWeight: '700',
                },
              ]}
            >
              {autoScan ? 'Stop' : 'Scan'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Interactive Blueprint Viewport */}
      <View style={[styles.bay, { backgroundColor: colors.bayBg }]}>
        <Animated.View
          renderToHardwareTextureAndroid={true}
          shouldRasterizeIOS={true}
          style={[
            styles.svgWrap,
            { aspectRatio: geom.viewBoxWidth / geom.viewBoxHeight },
            camStyle,
          ]}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox={`0 0 ${geom.viewBoxWidth} ${geom.viewBoxHeight}`}
          >
            <Defs>
              <SvgLinearGradient id="cabinGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor={colors.surface} />
                <Stop offset="100%" stopColor={colors.accentSoft} />
              </SvgLinearGradient>
              <RadialGradient id="spotGrad" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={colors.accent} stopOpacity="0.45" />
                <Stop offset="100%" stopColor={colors.accent} stopOpacity="0" />
              </RadialGradient>
            </Defs>

            <StaticChassisLayer
              geom={geom}
              bayGridColor={colors.bayGrid}
              surfaceMuted={colors.surfaceMuted}
              ink={colors.ink}
              inkMuted={colors.inkMuted}
              accent={colors.accent}
              onClearSelection={onClearSelection}
            />

            <StaticCabinLayer
              geom={geom}
              regNumber={vehicle.reg_number}
              surface={colors.surface}
              line={colors.line}
              ink={colors.ink}
              accent={colors.accent}
            />

            {/* Interactive Tires */}
            {geom.axles.map((axle) => {
              const axleTires = tiresByAxle.get(axle.axle_id) ?? [];
              const lSingle = axleTires.find(
                (t) => t.side === 'L' && t.sub_position === 'single'
              );
              const lOuter = axleTires.find(
                (t) => t.side === 'L' && t.sub_position === 'outer'
              );
              const lInner = axleTires.find(
                (t) => t.side === 'L' && t.sub_position === 'inner'
              );
              const rSingle = axleTires.find(
                (t) => t.side === 'R' && t.sub_position === 'single'
              );
              const rOuter = axleTires.find(
                (t) => t.side === 'R' && t.sub_position === 'outer'
              );
              const rInner = axleTires.find(
                (t) => t.side === 'R' && t.sub_position === 'inner'
              );

              const slot = (
                tire: TirePosition | undefined,
                tx: number,
                tw: number,
                th: number,
                isLeader: boolean,
                badge?: string
              ) => {
                if (!tire) return null;
                const tel = tireTelemetryMap.get(tire.id);
                if (!tel) return null;
                const isSel = selectedTireIds.has(tire.id);
                return (
                  <TireSlotItem
                    key={tire.id}
                    tire={tire}
                    x={tx}
                    y={axle.y}
                    w={tw}
                    h={th}
                    kmRun={tel.kmRun}
                    health={tel.health}
                    isSel={isSel}
                    dimmed={hasSelection && !isSel}
                    isLeader={isLeader}
                    badge={badge}
                    accent={colors.accent}
                    accentStrong={colors.accentStrong}
                    inkMuted={colors.inkMuted}
                    onSelect={handleTireTap}
                  />
                );
              };

              return (
                <G key={axle.axle_id}>
                  {!axle.isDual && slot(lSingle, cx - 72, 24, 50, true)}
                  {axle.isDual &&
                    slot(
                      lInner,
                      cx - 70,
                      21,
                      48,
                      !pairMode && Boolean(lInner && selectedTireIds.has(lInner.id)),
                      !pairMode ? 'IN' : undefined
                    )}
                  {axle.isDual &&
                    slot(
                      lOuter,
                      cx - 95,
                      21,
                      48,
                      pairMode || Boolean(lOuter && selectedTireIds.has(lOuter.id)),
                      !pairMode ? 'OUT' : undefined
                    )}

                  {!axle.isDual && slot(rSingle, cx + 72, 24, 50, true)}
                  {axle.isDual &&
                    slot(
                      rInner,
                      cx + 70,
                      21,
                      48,
                      !pairMode && Boolean(rInner && selectedTireIds.has(rInner.id)),
                      !pairMode ? 'IN' : undefined
                    )}
                  {axle.isDual &&
                    slot(
                      rOuter,
                      cx + 95,
                      21,
                      48,
                      pairMode || Boolean(rOuter && selectedTireIds.has(rOuter.id)),
                      !pairMode ? 'OUT' : undefined
                    )}
                </G>
              );
            })}
          </Svg>

          {Platform.OS === 'web' && (
            <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
              <Pressable
                onPress={onClearSelection}
                accessibilityRole="button"
                accessibilityLabel="Clear tire selection"
                style={StyleSheet.absoluteFill}
              />
              {geom.axles.map((axle) => {
                const axleTires = tiresByAxle.get(axle.axle_id) ?? [];
                const targets = !axle.isDual
                  ? [
                      {
                        tire: axleTires.find(
                          (t) => t.side === 'L' && t.sub_position === 'single'
                        ),
                        tx: cx - 72,
                        tw: 24,
                        th: 50,
                      },
                      {
                        tire: axleTires.find(
                          (t) => t.side === 'R' && t.sub_position === 'single'
                        ),
                        tx: cx + 72,
                        tw: 24,
                        th: 50,
                      },
                    ]
                  : [
                      {
                        tire: axleTires.find(
                          (t) => t.side === 'L' && t.sub_position === 'inner'
                        ),
                        tx: cx - 70,
                        tw: 21,
                        th: 48,
                      },
                      {
                        tire: axleTires.find(
                          (t) => t.side === 'L' && t.sub_position === 'outer'
                        ),
                        tx: cx - 95,
                        tw: 21,
                        th: 48,
                      },
                      {
                        tire: axleTires.find(
                          (t) => t.side === 'R' && t.sub_position === 'inner'
                        ),
                        tx: cx + 70,
                        tw: 21,
                        th: 48,
                      },
                      {
                        tire: axleTires.find(
                          (t) => t.side === 'R' && t.sub_position === 'outer'
                        ),
                        tx: cx + 95,
                        tw: 21,
                        th: 48,
                      },
                    ];

                return targets.map((item) => {
                  if (!item.tire) return null;
                  const t = item.tire;
                  return (
                    <Pressable
                      key={`hit-${t.id}`}
                      onPress={() => handleTireTap(t)}
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${axle.label} ${t.side === 'L' ? 'Left' : 'Right'} ${t.sub_position}`}
                      style={{
                        position: 'absolute',
                        left: `${((item.tx - item.tw / 2 - 4) / geom.viewBoxWidth) * 100}%`,
                        top: `${((axle.y - item.th / 2 - 4) / geom.viewBoxHeight) * 100}%`,
                        width: `${((item.tw + 8) / geom.viewBoxWidth) * 100}%`,
                        height: `${((item.th + 8) / geom.viewBoxHeight) * 100}%`,
                        cursor: 'pointer',
                      }}
                    />
                  );
                });
              })}
            </View>
          )}
        </Animated.View>

        {/* Health Legend Bar */}
        <View
          pointerEvents="none"
          style={[
            styles.legend,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
            <Text style={type.caption}>Good &lt;70%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#F59E0B' }]} />
            <Text style={type.caption}>Soon 70–90%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
            <Text style={type.caption}>Change &gt;90%</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

export const LorryChassisBay = React.memo(LorryChassisBayComponent);

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 6,
  },
  segWrap: {
    flexDirection: 'row',
    padding: 2,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  segBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  bay: {
    height: 410,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgWrap: {
    height: '100%',
    maxWidth: '100%',
    maxHeight: '100%',
    position: 'relative',
  },
  legend: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});

StaticChassisLayer.displayName = 'StaticChassisLayer';
StaticCabinLayer.displayName = 'StaticCabinLayer';
TireSlotItem.displayName = 'TireSlotItem';
