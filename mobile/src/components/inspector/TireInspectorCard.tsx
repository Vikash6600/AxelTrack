import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import type {
  HealthStatus,
  TireHistoryRecord,
  TirePosition,
  Vehicle,
} from '../../types/fleet';
import { Card, Divider } from '../../ui/components/primitives';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import { formatTirePositionName } from '../../utils/axleLayouts';
import {
  formatIndianNumber,
  formatKm,
  formatShortDate,
} from '../../utils/format';
import {
  computePairTelemetry,
  computeTireTelemetry,
  getHealthLabel,
} from '../../utils/telemetry';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface TireInspectorCardProps {
  vehicle: Vehicle;
  allVehicleTires: TirePosition[];
  selectedTires: TirePosition[];
  tireHistory: TireHistoryRecord[];
  pairMode: boolean;
  onSwitchToSingleMode: () => void;
  onSelectTireFromWatchlist: (tire: TirePosition) => void;
  onOpenReplace: () => void;
  onUpdateTargetKm: (ids: string[], targetKm: number) => void;
}

const RadialGauge: React.FC<{ percent: number; color: string }> = ({
  percent,
  color,
}) => {
  const { colors, type } = useAppTheme();
  const r = 34;
  const circ = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, percent));
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(clamped / 100, {
      duration: 650,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, progress]);

  const animProps = useAnimatedProps(() => ({
    strokeDashoffset: circ * (1 - progress.value),
  }));

  return (
    <View style={styles.gaugeWrap}>
      <Svg width={88} height={88} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={44}
          cy={44}
          r={r}
          fill="none"
          stroke={colors.line}
          strokeWidth={7}
        />
        <AnimatedCircle
          cx={44}
          cy={44}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={circ}
          animatedProps={animProps}
        />
      </Svg>
      <View style={styles.gaugeCenter}>
        <Text style={[type.number, { fontSize: 15 }]}>
          {Math.round(percent)}%
        </Text>
        <Text style={[type.caption, { fontSize: 9 }]}>USED</Text>
      </View>
    </View>
  );
};

export const TireInspectorCard: React.FC<TireInspectorCardProps> = ({
  vehicle,
  allVehicleTires,
  selectedTires,
  tireHistory,
  pairMode,
  onSwitchToSingleMode,
  onSelectTireFromWatchlist,
  onOpenReplace,
  onUpdateTargetKm,
}) => {
  const { colors, type } = useAppTheme();
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState('');

  const primary = selectedTires[0];
  const pairSummary = computePairTelemetry(
    selectedTires,
    vehicle.current_odometer
  );

  useEffect(() => {
    setEditingTarget(false);
    if (pairSummary) setTargetInput(String(pairSummary.targetKm));
  }, [primary?.id, selectedTires.length, pairSummary?.targetKm]);

  const statusColors: Record<HealthStatus, { bg: string; text: string }> = {
    healthy: { bg: colors.presentSoft, text: colors.present },
    warning: { bg: colors.halfSoft, text: colors.half },
    critical: { bg: colors.absentSoft, text: colors.absent },
  };

  if (!primary || !pairSummary) {
    const stats = allVehicleTires.map((t) => ({
      tire: t,
      tel: computeTireTelemetry(t, vehicle.current_odometer),
    }));
    const good = stats.filter((s) => s.tel.health === 'healthy').length;
    const warn = stats.filter((s) => s.tel.health === 'warning');
    const crit = stats.filter((s) => s.tel.health === 'critical');
    const watch = [...crit, ...warn].slice(0, 5);

    return (
      <Card style={{ gap: space.md }}>
        <View>
          <Text style={type.subtitle}>Tap Any Tire on the Chassis</Text>
          <Text style={[type.bodyMuted, { marginTop: 2 }]}>
            Inspect wear gauge, lifespan &amp; history—or tap Auto Scan above.
          </Text>
        </View>

        <View style={styles.summaryRow}>
          <View
            style={[
              styles.countBox,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
            ]}
          >
            <Text style={type.caption}>Good</Text>
            <Text style={[type.title, { color: colors.present }]}>{good}</Text>
          </View>
          <View
            style={[
              styles.countBox,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
            ]}
          >
            <Text style={type.caption}>Due Soon</Text>
            <Text style={[type.title, { color: colors.half }]}>
              {warn.length}
            </Text>
          </View>
          <View
            style={[
              styles.countBox,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
            ]}
          >
            <Text style={type.caption}>Change Now</Text>
            <Text style={[type.title, { color: colors.absent }]}>
              {crit.length}
            </Text>
          </View>
        </View>

        {watch.length > 0 && (
          <View style={{ gap: 6 }}>
            <Text style={type.label}>Priority Tire Watchlist</Text>
            {watch.map(({ tire, tel }) => (
              <Pressable
                key={tire.id}
                onPress={() => onSelectTireFromWatchlist(tire)}
                style={[
                  styles.watchRow,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.line,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[type.subtitle, { fontSize: 13 }]} numberOfLines={1}>
                    {formatTirePositionName(vehicle.wheel_config, tire, false)}
                  </Text>
                  <Text style={type.caption}>
                    {tire.tire_type} · {tire.brand}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={type.number}>{formatKm(tel.kmRun)}</Text>
                  <Text
                    style={[
                      type.caption,
                      {
                        color:
                          tel.health === 'critical'
                            ? colors.absent
                            : colors.half,
                      },
                    ]}
                  >
                    {Math.round(tel.percentUsed)}% used
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </Card>
    );
  }

  const sc = statusColors[pairSummary.health];
  const title = formatTirePositionName(
    vehicle.wheel_config,
    primary,
    pairMode && selectedTires.length > 1
  );
  const selectedPairIds = new Set(selectedTires.map((t) => t.pair_id));
  const selectedPosIds = new Set(selectedTires.map((t) => t.id));
  const history = tireHistory.filter((h) =>
    pairMode && selectedTires.length > 1
      ? selectedPairIds.has(h.pair_id)
      : selectedPosIds.has(h.position_id)
  );

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <View style={styles.badgesRow}>
            <View style={[styles.pill, { backgroundColor: colors.accent }]}>
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 10,
                  color: colors.onAccent,
                }}
              >
                {pairSummary.primary.tire_type.toUpperCase()}
              </Text>
            </View>
            <View style={[styles.pill, { backgroundColor: sc.bg }]}>
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 10,
                  color: sc.text,
                }}
              >
                {getHealthLabel(pairSummary.health)}
              </Text>
            </View>
          </View>
          <Text style={[type.subtitle, { marginTop: 4 }]}>{title}</Text>
          <Text style={type.caption}>{pairSummary.primary.brand}</Text>
        </View>

        <Pressable
          onPress={onOpenReplace}
          style={[styles.replaceBtn, { backgroundColor: colors.accent }]}
        >
          <MaterialCommunityIcons
            name="tire"
            size={14}
            color={colors.onAccent}
          />
          <Text
            style={{
              fontFamily: fonts.bold,
              fontSize: 12,
              color: colors.onAccent,
            }}
          >
            Replace
          </Text>
        </Pressable>
      </View>

      <Divider />

      <View style={styles.gaugeRow}>
        <RadialGauge percent={pairSummary.percentUsed} color={sc.text} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={type.caption}>Distance Covered</Text>
          <Text style={[type.title, { fontSize: 22 }]}>
            {formatKm(pairSummary.kmRun)}
          </Text>
          <Text style={type.caption}>
            Remaining: {formatKm(pairSummary.remainingKm)}
          </Text>

          {editingTarget ? (
            <View style={styles.targetEditRow}>
              <TextInput
                value={targetInput}
                onChangeText={setTargetInput}
                keyboardType="numeric"
                style={[
                  styles.targetInput,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.accent,
                    color: colors.ink,
                  },
                ]}
              />
              <Pressable
                onPress={() => {
                  const num = Number(targetInput);
                  if (Number.isFinite(num) && num >= 1000) {
                    onUpdateTargetKm(
                      selectedTires.map((t) => t.id),
                      num
                    );
                    setEditingTarget(false);
                  }
                }}
                style={[styles.saveMini, { backgroundColor: colors.accent }]}
              >
                <MaterialCommunityIcons
                  name="check"
                  size={14}
                  color={colors.onAccent}
                />
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setEditingTarget(true)}>
              <Text style={[type.caption, { color: colors.accent }]}>
                Target: {formatKm(pairSummary.targetKm)} (tap to edit)
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {pairSummary.hasSplitWear && pairMode && (
        <View
          style={[
            styles.splitBanner,
            { backgroundColor: colors.halfSoft, borderColor: colors.line },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[type.label, { color: colors.half }]}>
              Inner &amp; Outer differ
            </Text>
            <Text style={[type.caption, { color: colors.half }]}>
              {pairSummary.tires
                .map((t) => {
                  const m = computeTireTelemetry(t, vehicle.current_odometer);
                  return `${t.sub_position.toUpperCase()}: ${formatKm(m.kmRun)}`;
                })
                .join(' · ')}
            </Text>
          </View>
          <Pressable
            onPress={onSwitchToSingleMode}
            style={[
              styles.splitBtn,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            <Text style={type.caption}>Single</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.metaRow}>
        <View
          style={[
            styles.metaBox,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
          ]}
        >
          <Text style={type.caption}>Fitted Odo</Text>
          <Text style={[type.number, { marginTop: 2 }]}>
            {formatKm(pairSummary.primary.fitted_odo)}
          </Text>
        </View>
        <View
          style={[
            styles.metaBox,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
          ]}
        >
          <Text style={type.caption}>Fitted Date</Text>
          <Text style={[type.number, { marginTop: 2 }]}>
            {formatShortDate(pairSummary.primary.fitted_date)}
          </Text>
        </View>
      </View>

      {/* Position History */}
      <View style={{ gap: 6 }}>
        <Text style={type.label}>
          Position History ({history.length} removed)
        </Text>
        {history.length === 0 ? (
          <Text style={type.bodyMuted}>
            No archived tires on this position yet.
          </Text>
        ) : (
          history.slice(0, 5).map((item) => (
            <View
              key={item.id}
              style={[
                styles.histRow,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.line,
                },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[type.subtitle, { fontSize: 12 }]}>
                  {item.tire_type} · {item.brand}
                </Text>
                <Text style={type.caption}>
                  Removed {formatShortDate(item.removed_date)} ·{' '}
                  {formatIndianNumber(item.fitted_odo)} →{' '}
                  {formatIndianNumber(item.removed_odo)} km
                </Text>
              </View>
              <Text style={[type.number, { color: colors.present }]}>
                {formatKm(item.total_km_run)}
              </Text>
            </View>
          ))
        )}
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  summaryRow: { flexDirection: 'row', gap: 8 },
  countBox: {
    flex: 1,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  watchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgesRow: { flexDirection: 'row', gap: 6 },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  replaceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  gaugeRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  gaugeWrap: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetEditRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  targetInput: {
    width: 90,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
  },
  saveMini: {
    padding: 6,
    borderRadius: radius.sm,
  },
  splitBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  splitBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  metaRow: { flexDirection: 'row', gap: 8 },
  metaBox: {
    flex: 1,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 8,
  },
});
