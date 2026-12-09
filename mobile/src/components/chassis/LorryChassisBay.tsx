import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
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
import { radius, space } from '../../ui/theme/theme';
import { buildChassisGeometry } from '../../utils/axleLayouts';
import { formatKm } from '../../utils/format';
import { computeTireTelemetry } from '../../utils/telemetry';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedLine = Animated.createAnimatedComponent(Line);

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
  healthy: '#4CB07D',
  warning: '#E0A445',
  critical: '#E2766B',
};

const AnimatedRadarRing: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
}> = ({ x, y, w, h }) => {
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.value = 0;
    pulse.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.out(Easing.ease) }),
      -1,
      false
    );
  }, [x, y, pulse]);

  const rectProps = useAnimatedProps(() => {
    const expand = pulse.value * 9;
    return {
      x: x - w / 2 - 4 - expand,
      y: y - h / 2 - 4 - expand,
      width: w + 8 + expand * 2,
      height: h + 8 + expand * 2,
      opacity: 0.9 - pulse.value * 0.9,
    };
  });

  return (
    <AnimatedRect
      animatedProps={rectProps}
      rx={9}
      fill="none"
      stroke="#48B89F"
      strokeWidth={1.8}
    />
  );
};

const AnimatedLaserSweep: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
}> = ({ x, y, w, h }) => {
  const sweep = useSharedValue(0);

  useEffect(() => {
    sweep.value = 0;
    sweep.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [x, y, sweep]);

  const lineProps = useAnimatedProps(() => {
    const cy = y - h / 2 + 4 + sweep.value * (h - 8);
    return { y1: cy, y2: cy };
  });

  return (
    <AnimatedLine
      animatedProps={lineProps}
      x1={x - w / 2 + 2}
      x2={x + w / 2 - 2}
      stroke="#95DCCB"
      strokeWidth={2}
    />
  );
};

export const LorryChassisBay: React.FC<LorryChassisBayProps> = ({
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

  // Smooth Reanimated Camera Pan & Zoom
  const camScale = useSharedValue(1);
  const camX = useSharedValue(0);
  const camY = useSharedValue(0);

  useEffect(() => {
    if (!cameraFocus || selectedTireIds.size === 0) {
      camScale.value = withSpring(1, { damping: 22, stiffness: 180 });
      camX.value = withSpring(0, { damping: 22, stiffness: 180 });
      camY.value = withSpring(0, { damping: 22, stiffness: 180 });
      return;
    }

    const first = tires.find((t) => selectedTireIds.has(t.id));
    const axle = first
      ? geom.axles.find((a) => a.axle_id === first.axle_id)
      : undefined;
    if (!first || !axle) return;

    const normY = axle.y / geom.viewBoxHeight - 0.5;
    const normX = first.side === 'L' ? -0.14 : 0.14;
    camScale.value = withSpring(1.36, { damping: 22, stiffness: 170 });
    camX.value = withSpring(-normX * 150, { damping: 22, stiffness: 170 });
    camY.value = withSpring(-normY * 220, { damping: 22, stiffness: 170 });
  }, [cameraFocus, selectedTireIds, tires, geom.axles, geom.viewBoxHeight]);

  const camStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: camX.value },
      { translateY: camY.value },
      { scale: camScale.value },
    ],
  }));

  const hasSelection = selectedTireIds.size > 0;
  const cx = geom.centerX;

  const crossMemberYs: number[] = [];
  for (let y = geom.railStartY + 24; y < geom.railEndY - 12; y += 44) {
    crossMemberYs.push(y);
  }

  const gridXs = [40, 80, 120, 160, 200, 240, 280, 320, 360, 400];
  const gridYs: number[] = [];
  for (let gy = 40; gy < geom.viewBoxHeight; gy += 40) gridYs.push(gy);

  const renderTire = (
    tire: TirePosition,
    x: number,
    y: number,
    w: number,
    h: number,
    isLeader: boolean,
    badge?: string
  ) => {
    const tel = computeTireTelemetry(tire, vehicle.current_odometer);
    const stroke = HEALTH_STROKE[tel.health];
    const isSel = selectedTireIds.has(tire.id);
    const dimmed = hasSelection && !isSel;
    const isLeft = tire.side === 'L';
    const isOuterDual = tire.sub_position === 'outer';
    const pillW = 96;
    const pillX = isOuterDual
      ? Math.max(8, Math.min(412 - pillW, isLeft ? x - 12 : x - pillW + 12))
      : isLeft
      ? Math.max(8, x - w / 2 - 20 - pillW)
      : Math.min(412 - pillW, x + w / 2 + 20);
    const pillY = isOuterDual ? y - h / 2 - 44 : y - 24;

    return (
      <G
        key={tire.id}
        opacity={dimmed ? 0.28 : 1}
        onPress={() => {
          if (autoScan) setAutoScan(false);
          onSelectTire(tire);
        }}
      >
        {isSel && (
          <>
            <Ellipse
              cx={x}
              cy={y}
              rx={w * 1.1}
              ry={h * 0.85}
              fill="url(#spotGrad)"
            />
            <AnimatedRadarRing x={x} y={y} w={w} h={h} />
          </>
        )}

        {/* Tire body */}
        <Rect
          x={x - w / 2}
          y={y - h / 2}
          width={w}
          height={h}
          rx={5}
          fill="#111C17"
          stroke={isSel ? '#48B89F' : stroke}
          strokeWidth={isSel ? 2.4 : 1.8}
        />

        {/* Tread grooves */}
        {[-16, -8, 0, 8, 16].map((offset) => (
          <Line
            key={offset}
            x1={x - w / 2 + 3}
            y1={y + offset}
            x2={x + w / 2 - 3}
            y2={y + offset + 2}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth={1.3}
          />
        ))}

        {/* Wear bar */}
        <Rect
          x={x - w / 2 + 3}
          y={y + h / 2 - 5}
          width={w - 6}
          height={2.5}
          rx={1.2}
          fill={stroke}
        />

        {isSel && <AnimatedLaserSweep x={x} y={y} w={w} h={h} />}

        {badge && (
          <SvgText
            x={x}
            y={y - h / 2 - 4}
            textAnchor="middle"
            fontSize={7.5}
            fontWeight="700"
            fill={colors.inkMuted}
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
              fill="#0B0F0E"
              stroke="#48B89F"
              strokeWidth={1.2}
            />
            <SvgText
              x={pillX + 8}
              y={pillY + 10.5}
              fontSize={7}
              fontWeight="700"
              fill="#95DCCB"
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
              {formatKm(tel.kmRun)}
            </SvgText>
          </G>
        )}
      </G>
    );
  };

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
      <Pressable
        onPress={onClearSelection}
        style={[styles.bay, { backgroundColor: colors.bayBg }]}
      >
        <Animated.View style={[styles.svgWrap, camStyle]}>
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
                <Stop offset="0%" stopColor="#48B89F" stopOpacity="0.45" />
                <Stop offset="100%" stopColor="#48B89F" stopOpacity="0" />
              </RadialGradient>
            </Defs>

            {/* Blueprint grid */}
            {gridXs.map((gx) => (
              <Line
                key={`gx-${gx}`}
                x1={gx}
                y1={0}
                x2={gx}
                y2={geom.viewBoxHeight}
                stroke={colors.bayGrid}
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
                stroke={colors.bayGrid}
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
              fill={colors.surfaceMuted}
              stroke="#64748B"
              strokeWidth={1.1}
            />
            <SvgText
              x={cx - 54}
              y={geom.fuelTankY + 26}
              textAnchor="middle"
              fontSize={5.5}
              fontWeight="700"
              fill={colors.ink}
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
              fill="#48B89F"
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
            <Rect x={cx - 67} y={geom.railEndY + 0.5} width={16} height={5.5} rx={1.5} fill="#E2766B" />
            <Rect x={cx + 51} y={geom.railEndY + 0.5} width={16} height={5.5} rx={1.5} fill="#E2766B" />

            {/* Axles & Tires */}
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
              const beamL = axle.isDual ? cx - 96 : cx - 72;
              const beamR = axle.isDual ? cx + 96 : cx + 72;

              return (
                <G key={axle.axle_id}>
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
                      <Circle cx={cx} cy={axle.y} r={4} fill="#48B89F" />
                    </G>
                  )}
                  <SvgText
                    x={cx}
                    y={axle.y + (axle.kind === 'drive' ? 22 : 16)}
                    textAnchor="middle"
                    fontSize={7.5}
                    fontWeight="700"
                    fill={colors.inkMuted}
                  >
                    {axle.shortLabel}
                  </SvgText>

                  {!axle.isDual && lSingle && renderTire(lSingle, cx - 72, axle.y, 24, 50, true)}
                  {axle.isDual && lInner && renderTire(lInner, cx - 70, axle.y, 21, 48, !pairMode && selectedTireIds.has(lInner.id), !pairMode ? 'IN' : undefined)}
                  {axle.isDual && lOuter && renderTire(lOuter, cx - 95, axle.y, 21, 48, pairMode || selectedTireIds.has(lOuter.id), !pairMode ? 'OUT' : undefined)}

                  {!axle.isDual && rSingle && renderTire(rSingle, cx + 72, axle.y, 24, 50, true)}
                  {axle.isDual && rInner && renderTire(rInner, cx + 70, axle.y, 21, 48, !pairMode && selectedTireIds.has(rInner.id), !pairMode ? 'IN' : undefined)}
                  {axle.isDual && rOuter && renderTire(rOuter, cx + 95, axle.y, 21, 48, pairMode || selectedTireIds.has(rOuter.id), !pairMode ? 'OUT' : undefined)}
                </G>
              );
            })}

            {/* Front Cabin */}
            <G>
              <Rect x={cx - 86} y={50} width={7} height={22} rx={2.5} fill="#0B0F0E" stroke="#48B89F" strokeWidth={0.9} />
              <Rect x={cx + 79} y={50} width={7} height={22} rx={2.5} fill="#0B0F0E" stroke="#48B89F" strokeWidth={0.9} />
              <Path
                d={`M ${cx - 56} ${geom.cabinTopY + 12} Q ${cx - 56} ${geom.cabinTopY} ${cx - 38} ${geom.cabinTopY} L ${cx + 38} ${geom.cabinTopY} Q ${cx + 56} ${geom.cabinTopY} ${cx + 56} ${geom.cabinTopY + 12} L ${cx + 62} ${geom.cabinTopY + geom.cabinHeight - 10} Q ${cx + 62} ${geom.cabinTopY + geom.cabinHeight} ${cx + 50} ${geom.cabinTopY + geom.cabinHeight} L ${cx - 50} ${geom.cabinTopY + geom.cabinHeight} Q ${cx - 62} ${geom.cabinTopY + geom.cabinHeight} ${cx - 62} ${geom.cabinTopY + geom.cabinHeight - 10} Z`}
                fill="url(#cabinGrad)"
                stroke={colors.accent}
                strokeWidth={1.6}
                fillOpacity={0.94}
              />
              <Path
                d={`M ${cx - 48} ${geom.cabinTopY + 16} Q ${cx} ${geom.cabinTopY + 8} ${cx + 48} ${geom.cabinTopY + 16} L ${cx + 44} ${geom.cabinTopY + 38} Q ${cx} ${geom.cabinTopY + 32} ${cx - 44} ${geom.cabinTopY + 38} Z`}
                fill="#0B1914"
                stroke="#48B89F"
                strokeWidth={0.9}
              />
              <Rect
                x={cx - 34}
                y={geom.cabinTopY + 48}
                width={68}
                height={38}
                rx={7}
                fill={colors.surface}
                stroke={colors.line}
                strokeWidth={1}
              />
              <SvgText
                x={cx}
                y={geom.cabinTopY + 71}
                textAnchor="middle"
                fontSize={7.5}
                fontWeight="700"
                fill={colors.ink}
              >
                {vehicle.reg_number}
              </SvgText>
            </G>
          </Svg>
        </Animated.View>

        {/* Health Legend Bar */}
        <View
          style={[
            styles.legend,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#4CB07D' }]} />
            <Text style={type.caption}>Good &lt;70%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#E0A445' }]} />
            <Text style={type.caption}>Soon 70–90%</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#E2766B' }]} />
            <Text style={type.caption}>Change &gt;90%</Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
};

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
    width: '100%',
    height: '100%',
    maxWidth: 370,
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
