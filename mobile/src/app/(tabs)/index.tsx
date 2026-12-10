import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollHeader } from '../../components/shell/ScrollHeader';
import { useHomeSections } from '../../store/homeSectionsStore';
import { setFocusedTireId } from '../../store/tireFocusStore';
import { useFleetStore } from '../../store/useFleetStore';
import { useModals } from '../../store/useModals';
import { useShell } from '../../store/useShell';
import {
  Card,
  Divider,
  PressableScale,
} from '../../ui/components/primitives';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import {
  formatTirePositionName,
  getWheelConfigMeta,
} from '../../utils/axleLayouts';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
} from '../../utils/format';
import {
  computeOilTelemetry,
  computeTireTelemetry,
  computeTripBenchmarkStatus,
  OIL_SERVICE_META,
} from '../../utils/telemetry';

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function todayDisplay(): string {
  return new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

const TOP_ACTIONS = 3;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { colors, type } = useAppTheme();
  const { sections } = useHomeSections();
  const {
    state,
    fleetSummaries,
    selectVehicle,
  } = useFleetStore();
  const { openQuickTrip, openQuickOil } = useModals();
  const { openManagement } = useShell();

  const [showAllActions, setShowAllActions] = useState(false);

  const fleetTotals = useMemo(() => {
    const dist = state.trips.reduce((s, t) => s + Math.max(0, t.distance_km), 0);
    const diesel = state.trips.reduce(
      (s, t) => s + Math.max(0, t.diesel_liters),
      0
    );
    return {
      dist,
      diesel,
      avg: diesel > 0 ? dist / diesel : 0,
    };
  }, [state.trips]);

  const alertCounts = useMemo(() => {
    const tiresDue = fleetSummaries.reduce((s, f) => s + f.tireAlerts, 0);
    const oilsDue = fleetSummaries.reduce((s, f) => s + f.oilAlerts, 0);
    return { tiresDue, oilsDue };
  }, [fleetSummaries]);

  const actionItems = useMemo(() => {
    const list: Array<{
      id: string;
      danger: boolean;
      title: string;
      subtitle: string;
      badge: string;
      onPress: () => void;
    }> = [];
    const vehMap = new Map(state.vehicles.map((v) => [v.id, v]));

    for (const t of state.tire_positions) {
      const v = vehMap.get(t.vehicle_id);
      if (!v) continue;
      const tel = computeTireTelemetry(t, v.current_odometer);
      if (tel.health === 'healthy') continue;
      list.push({
        id: `t-${t.id}`,
        danger: tel.health === 'critical',
        title: `${v.reg_number} · ${formatTirePositionName(
          v.wheel_config,
          t,
          false
        )}`,
        subtitle: `${t.tire_type} · ${formatKm(tel.kmRun)} run (${formatKm(
          tel.remainingKm
        )} left)`,
        badge: tel.health === 'critical' ? 'Change' : 'Soon',
        onPress: () => {
          selectVehicle(v.id);
          setFocusedTireId(t.id);
          openManagement('tyre');
        },
      });
    }

    for (const o of state.oil_services) {
      const v = vehMap.get(o.vehicle_id);
      if (!v) continue;
      const tel = computeOilTelemetry(o, v.current_odometer);
      if (tel.health === 'healthy') continue;
      const meta = OIL_SERVICE_META[o.service_type];
      list.push({
        id: `o-${o.id}`,
        danger: tel.health === 'critical',
        title: `${v.reg_number} · ${meta.label}`,
        subtitle: `${formatKm(tel.kmRun)} / ${formatKm(o.interval_km)}`,
        badge: tel.health === 'critical' ? 'Overdue' : 'Due Soon',
        onPress: () => {
          selectVehicle(v.id);
          openManagement('oil');
        },
      });
    }

    for (const tr of state.trips.slice(0, 8)) {
      const bench = computeTripBenchmarkStatus(tr, state.routes);
      if (bench.status !== 'low') continue;
      const v = vehMap.get(tr.vehicle_id);
      if (!v) continue;
      list.push({
        id: `tr-${tr.id}`,
        danger: false,
        title: `${v.reg_number} · Low Mileage (${formatMileage(
          tr.avg_mileage
        )})`,
        subtitle: `${tr.route} (${bench.label})`,
        badge: 'Fuel Check',
        onPress: () => {
          selectVehicle(v.id);
          router.navigate('/trips');
        },
      });
    }

    return list.sort((a, b) => Number(b.danger) - Number(a.danger));
  }, [
    state.vehicles,
    state.tire_positions,
    state.oil_services,
    state.trips,
    state.routes,
    selectVehicle,
    openManagement,
  ]);

  const shownActions = showAllActions
    ? actionItems
    : actionItems.slice(0, TOP_ACTIONS);

  // 4 clean uniform quick actions (Log Trip, Manage, Chassis, Insights)
  const quickButtons = [
    {
      label: 'Log Trip',
      icon: 'plus' as const,
      onPress: openQuickTrip,
    },
    {
      label: 'Manage',
      icon: 'cog-outline' as const,
      onPress: () => openManagement('tyre'),
    },
    {
      label: 'Chassis',
      icon: 'truck-outline' as const,
      onPress: () => openManagement('tyre'),
    },
    {
      label: 'Insights',
      icon: 'chart-line' as const,
      onPress: () => router.navigate('/insights'),
    },
  ];

  const onTripCount = state.vehicles.filter((v) => v.status === 'On Trip').length;
  const bayCount = state.vehicles.filter((v) => v.status === 'Service Bay').length;

  const lastTrip = state.trips[0];
  const lastTripVeh = lastTrip
    ? state.vehicles.find((v) => v.id === lastTrip.vehicle_id)
    : undefined;
  const lastTripDriver = lastTrip
    ? state.drivers.find((d) => d.id === lastTrip.driver_id)
    : undefined;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        padding: space.lg,
        paddingBottom: insets.bottom + 112,
        gap: space.lg,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Scrollable Borewise-style top row (scrolls away cleanly with page) */}
      <ScrollHeader caption={todayDisplay()} label={getGreeting()} />

      <Text style={type.display}>Truck at glance</Text>

      {/* 1. Hero Card: Fleet Efficiency & Mileage */}
      {sections.heroMileage && (
        <PressableScale
          onPress={() => router.navigate('/insights')}
          scaleTo={0.985}
        >
          <LinearGradient
            colors={[colors.heroStart, colors.heroEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.heroOverline}>
                  FLEET EFFICIENCY · {state.vehicles.length} LORRIES
                </Text>
                <View style={styles.heroStatRow}>
                  <Text style={styles.heroNumber}>
                    {fleetTotals.avg > 0 ? fleetTotals.avg.toFixed(2) : '—'}
                  </Text>
                  <Text style={styles.heroUnit}>km/L</Text>
                </View>
              </View>

              <View style={styles.heroBadge}>
                <View
                  style={[styles.liveDot, { backgroundColor: colors.present }]}
                />
                <Text style={styles.heroBadgeText}>
                  {onTripCount} Trip · {bayCount} Bay
                </Text>
              </View>
            </View>

            <View style={styles.heroCells}>
              <View style={styles.heroSubPill}>
                <Text style={styles.heroCellLabel}>Distance</Text>
                <Text style={styles.heroCellValue} numberOfLines={1}>
                  {formatKm(fleetTotals.dist)}
                </Text>
              </View>
              <View style={styles.heroSubPill}>
                <Text style={styles.heroCellLabel}>Diesel</Text>
                <Text
                  style={[styles.heroCellValue, { color: '#6EE7B7' }]}
                  numberOfLines={1}
                >
                  {formatIndianNumber(fleetTotals.diesel)} L
                </Text>
              </View>
              <View style={styles.heroSubPill}>
                <Text style={styles.heroCellLabel}>Alerts</Text>
                <Text
                  style={[styles.heroCellValue, { color: '#FCD34D' }]}
                  numberOfLines={1}
                >
                  {alertCounts.tiresDue}T · {alertCounts.oilsDue} Oil
                </Text>
              </View>
            </View>
          </LinearGradient>
        </PressableScale>
      )}

      {/* 2. 4 Uniform One-Tap Quick Actions */}
      {sections.quickActions && (
        <View style={styles.quickRow}>
          {quickButtons.map((q) => (
            <PressableScale
              key={q.label}
              onPress={q.onPress}
              scaleTo={0.93}
              style={styles.quickItem}
            >
              <View
                style={[
                  styles.quickIcon,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.line,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={q.icon}
                  size={21}
                  color={colors.accent}
                />
              </View>
              <Text style={[type.caption, styles.quickLabel]} numberOfLines={1}>
                {q.label}
              </Text>
            </PressableScale>
          ))}
        </View>
      )}

      {/* 3. Fleet Lorries Card */}
      {sections.fleetLorries && (
        <Card style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={[type.label, { textTransform: 'uppercase', letterSpacing: 0.7 }]}>
              Fleet Lorries
            </Text>
            <Pressable onPress={() => openManagement('tyre')}>
              <Text style={[type.label, { color: colors.accentStrong }]}>
                Inspect ›
              </Text>
            </Pressable>
          </View>

          <View>
            {fleetSummaries.map((s, idx) => {
              const meta = getWheelConfigMeta(s.vehicle.wheel_config);
              const badgeTone =
                s.vehicle.status === 'On Trip'
                  ? { bg: colors.presentSoft, fg: colors.present, label: 'Trip' }
                  : s.vehicle.status === 'Service Bay'
                  ? { bg: colors.halfSoft, fg: colors.half, label: 'Bay' }
                  : { bg: colors.surfaceMuted, fg: colors.inkMuted, label: 'Idle' };

              return (
                <View key={s.vehicle.id}>
                  {idx > 0 && <Divider />}
                  <Pressable
                    onPress={() => {
                      selectVehicle(s.vehicle.id);
                      openManagement('tyre');
                    }}
                    style={styles.lorryRow}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={styles.lorryTitleRow}>
                        <Text style={[type.number, { fontSize: 13 }]}>
                          {s.vehicle.reg_number}
                        </Text>
                        <View
                          style={[
                            styles.miniBadge,
                            { backgroundColor: colors.surfaceMuted },
                          ]}
                        >
                          <Text
                            style={{
                              fontFamily: fonts.bold,
                              fontSize: 10,
                              color: colors.inkMuted,
                            }}
                          >
                            {meta.badge}
                          </Text>
                        </View>
                      </View>
                      <Text style={[type.caption, { marginTop: 2 }]}>
                        {formatKm(s.vehicle.current_odometer)} ·{' '}
                        <Text style={{ color: colors.present, fontFamily: fonts.bold }}>
                          {s.avgMileage > 0 ? formatMileage(s.avgMileage) : '—'}
                        </Text>
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: badgeTone.bg },
                      ]}
                    >
                      <Text
                        style={{
                          fontFamily: fonts.bold,
                          fontSize: 10,
                          color: badgeTone.fg,
                        }}
                      >
                        {badgeTone.label}
                      </Text>
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </Card>
      )}

      {/* 4. Needs Action Queue */}
      {sections.needsAction && (
        <View style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={type.title}>Needs action</Text>
            {actionItems.length > TOP_ACTIONS && (
              <Pressable onPress={() => setShowAllActions((v) => !v)}>
                <Text style={[type.label, { color: colors.accentStrong }]}>
                  {showAllActions
                    ? 'Show less'
                    : `See all ${actionItems.length} ›`}
                </Text>
              </Pressable>
            )}
          </View>

          {actionItems.length === 0 ? (
            <Card style={styles.rowCenter}>
              <MaterialCommunityIcons
                name="check-circle-outline"
                size={20}
                color={colors.present}
              />
              <Text style={type.body}>
                All clear — nothing needs action right now.
              </Text>
            </Card>
          ) : (
            <Card padded={false}>
              {shownActions.map((act, idx) => (
                <View key={act.id}>
                  {idx > 0 && <Divider />}
                  <Pressable onPress={act.onPress} style={styles.actionRow}>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[type.subtitle, { fontSize: 13 }]}
                        numberOfLines={1}
                      >
                        {act.title}
                      </Text>
                      <Text style={type.caption} numberOfLines={1}>
                        {act.subtitle}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.actionBadge,
                        {
                          backgroundColor: act.danger
                            ? colors.absentSoft
                            : colors.halfSoft,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontFamily: fonts.bold,
                          fontSize: 10,
                          color: act.danger ? colors.absent : colors.half,
                        }}
                      >
                        {act.badge}
                      </Text>
                    </View>
                  </Pressable>
                </View>
              ))}
            </Card>
          )}
        </View>
      )}

      {/* 5. Last Handover Strip */}
      {sections.lastHandover && lastTrip && (
        <PressableScale onPress={() => router.navigate('/trips')} scaleTo={0.985}>
          <Card style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 10,
                  letterSpacing: 0.8,
                  textTransform: 'uppercase',
                  color: colors.inkMuted,
                }}
              >
                Last Handover
              </Text>
              <Text
                style={[type.subtitle, { fontSize: 13, marginTop: 3 }]}
                numberOfLines={1}
              >
                {lastTripVeh?.reg_number ?? 'Lorry'} ·{' '}
                {lastTripDriver?.name ?? 'Driver'} ·{' '}
                <Text style={{ color: colors.present }}>
                  {formatMileage(lastTrip.avg_mileage)}
                </Text>
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={colors.accentStrong}
            />
          </Card>
        </PressableScale>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 26,
    padding: 18,
    gap: 16,
    shadowColor: '#0C4A6E',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  heroOverline: {
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 0.9,
    color: 'rgba(186, 230, 253, 0.82)',
  },
  heroStatRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 4,
  },
  heroNumber: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: 36,
    color: '#F8FAFC',
    fontVariant: ['tabular-nums'],
  },
  heroUnit: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: 'rgba(186, 230, 253, 0.86)',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  heroBadgeText: {
    fontFamily: fonts.bold,
    fontSize: 10,
    color: '#F8FAFC',
  },
  heroCells: {
    flexDirection: 'row',
    gap: 8,
  },
  heroSubPill: {
    flex: 1,
    borderRadius: 14,
    padding: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  heroCellLabel: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: 'rgba(186, 230, 253, 0.82)',
  },
  heroCellValue: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    marginTop: 3,
  },
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  quickIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    textAlign: 'center',
    fontSize: 11,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lorryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  lorryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
  },
  actionBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
});
