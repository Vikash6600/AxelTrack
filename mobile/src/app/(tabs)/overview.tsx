import { ActionButton, LogTripButton } from '../../ui/components/ActionButton';
import { latestTrip } from '../../utils/fleetSync';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { sync } from '../../api/fleetApi';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  formatKm,
  formatMileage,
} from '../../utils/format';
import {
  computeOilTelemetry,
  computeTireTelemetry,
  computeTripBenchmarkStatus,
  OIL_SERVICE_META,
} from '../../utils/telemetry';

const TOP_ACTIONS = 1;
const road = 'M430 18C357 96 267 88 263 134S390 160 344 218S233 250 246 308S332 340 343 400';

function RouteArt() {
  const { colors } = useAppTheme();
  return (
    <Svg pointerEvents="none" width="100%" height={385} viewBox="0 0 400 385" preserveAspectRatio="xMaxYMin slice" style={{ position: 'absolute', maxWidth: 400, top: 0, right: 0 }}>
      <G stroke={colors.accentStrong} strokeWidth={0.7} fill="none">
        {Array.from({ length: 52 }, (_, i) => {
          const n = i * 5.2;
          return <Path key={i} opacity={i / 145} d={'M'+(91+n)+' -22 C'+(105+n)+' 76 '+(238+n)+' 54 '+(200+n*.88)+' 111 S'+(118+n*.87)+' 172 '+(171+n*.73)+' 218 S'+(343+n*.8)+' 278 '+(168+n*.9)+' 428'} />;
        })}
      </G>
      <Path d={road} fill="none" stroke={colors.glassEdge} strokeWidth={9} />
      <Path d={road} fill="none" stroke={colors.accentStrong} strokeWidth={2.8} />
      <Path d={road} fill="none" stroke={colors.bg} strokeDasharray="2 6" />
      <Circle cx={263} cy={134} r={30} fill={colors.accentSoft} />
      <Circle cx={263} cy={134} r={20} fill={colors.accent} stroke={colors.glassEdge} strokeWidth={3} />
      <Path d="M0 -11 8 9 0 5 -8 9Z" transform="translate(263 134) rotate(18)" fill={colors.onAccent} />
    </Svg>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { colors, type, toggleScheme } = useAppTheme();
  const { sections } = useHomeSections();
  const {
    state,
    fleetSummaries,
    selectVehicle,
  } = useFleetStore();
  const { openTripDetail } = useModals();
  const { openManagement, openDrawer } = useShell();

  const [showAllActions, setShowAllActions] = useState(false);

  const status = React.useSyncExternalStore(sync.subscribe, sync.status, sync.status);
  const [filter, setFilter] = useState<string>();
  const visibleFleet = fleetSummaries.filter(s => !filter || s.vehicle.status === filter);
  const statuses = [
    ['On Trip', 'On trip', colors.present],
    ['Idle / Handover', 'Idle', colors.inkMuted],
    ['Service Bay', 'In service', colors.half],
  ];
  const actionItems = useMemo(() => {
    const list: {
      id: string;
      danger: boolean;
      title: string;
      subtitle: string;
      badge: string;
      onPress: () => void;
    }[] = [];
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

  const lastTrip = latestTrip(state.trips);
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
      <RouteArt />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable accessibilityLabel="Open side menu" accessibilityRole="button" onPress={openDrawer} hitSlop={6}>
          <Svg width={34} height={34} viewBox="0 0 36 36">
            <Path fill={colors.ink} d="M1 30 15 5h6L7 30Zm10 0L23 9l12 21h-7l-5-10-6 10Z" />
            <Path fill={colors.accentStrong} d="M20 30l3-5 3 5Z" />
          </Svg>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[type.title, { fontSize: 19 }]}>Axle<Text style={{ fontFamily: fonts.medium }}>Pulse</Text></Text>
          <Text style={type.caption}>Fleet overview</Text>
        </View>
        <Pressable accessibilityLabel="Switch theme" accessibilityRole="button" style={[styles.round, { backgroundColor: colors.surface }]} onPress={toggleScheme}>
          <MaterialCommunityIcons name="theme-light-dark" size={20} color={colors.ink} />
        </Pressable>
        <Pressable accessibilityLabel={actionItems.length + ' alerts'} accessibilityRole="button" style={[styles.round, { backgroundColor: colors.surface }]} onPress={() => setShowAllActions(v => !v)}>
          <MaterialCommunityIcons name="bell-outline" size={20} color={colors.ink} />
        </Pressable>
      </View>
      {!!status && <Text accessibilityRole="button" style={type.label} onPress={sync.retry}>{status}</Text>}
      {sections.heroMileage && <View>
        <Text style={type.label}><MaterialCommunityIcons name="routes" size={16} /> Total trips</Text>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/trips')} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ flexShrink: 1, fontSize: 64, fontFamily: fonts.medium, letterSpacing: -3, color: colors.ink }}>{state.trips.length.toLocaleString('en-IN')}</Text>
          <Text style={[type.title, { fontSize: 21 }]}>completed ↗</Text>
        </Pressable>
        <View style={{ flexDirection: 'row' }}>
          {statuses.map(([value, label, tone], i) => (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: filter === value }}
              onPress={() => setFilter(filter === value ? undefined : value)}
              style={{ flex: 1, paddingLeft: i ? 12 : 3, paddingVertical: 4, borderLeftWidth: i ? 1 : 0, borderColor: colors.line, backgroundColor: filter === value ? colors.accentSoft : 'transparent' }}>
              <Text style={type.title}>{state.vehicles.filter(v => v.status === value).length}</Text>
              <Text style={type.caption}><Text style={{ color: tone }}>● </Text>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>}
      {sections.quickActions && (
        <View style={styles.quickRow}>
          <View style={styles.quickItem}>
            <LogTripButton />
          </View>
          <View style={styles.quickItem}>
            <ActionButton secondary label="Inspect tyres" icon="line-scan" onPress={() => openManagement('tyre')} />
          </View>
        </View>
      )}

      {(sections.needsAction || showAllActions) && (
        <View style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={type.title}>Needs attention</Text>
            {(actionItems.length > 0 || showAllActions) && (
              <Pressable onPress={() => setShowAllActions((v) => !v)}>
                <Text style={[type.label, { color: colors.accentStrong }]}>
                  {showAllActions
                    ? 'Show less'
                    : `${actionItems.length} alerts ↗`}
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

                      >
                        {act.title}
                      </Text>
                      <Text style={type.caption} >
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


      {(sections.fleetLorries || filter) && (
        <Card style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={type.title}>{filter ? statuses.find(s => s[0] === filter)?.[1] : 'My fleet'}</Text>
            {filter ? <Pressable onPress={() => setFilter(undefined)}><Text style={type.label}>View all</Text></Pressable>
              : <Text style={type.caption}>{visibleFleet.length} {visibleFleet.length === 1 ? 'lorry' : 'lorries'}</Text>}
          </View>

          <View>
            {!visibleFleet.length && <Text style={type.body}>No lorries in this view</Text>}
            {visibleFleet.map((s, idx) => {
              const meta = getWheelConfigMeta(s.vehicle.wheel_config);
              const badgeTone =
                s.vehicle.status === 'On Trip'
                  ? { bg: colors.presentSoft, fg: colors.present, label: 'On trip' }
                  : s.vehicle.status === 'Service Bay'
                  ? { bg: colors.halfSoft, fg: colors.half, label: 'In service' }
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

      {sections.lastHandover && lastTrip && (
        <PressableScale onPress={() => openTripDetail(lastTrip)} scaleTo={0.985}>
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
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickItem: { flexGrow: 1, flexBasis: 100 },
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
