import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { ScrollHeader } from '../../components/shell/ScrollHeader';
import { useFleetStore } from '../../store/useFleetStore';
import { useModals } from '../../store/useModals';
import type { WheelConfig } from '../../types/fleet';
import { AnimatedBar, Card } from '../../ui/components/primitives';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { radius, space } from '../../ui/theme/theme';
import { getWheelConfigMeta } from '../../utils/axleLayouts';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  formatShortDate,
} from '../../utils/format';
import { computeDriverStats, computeRouteStats } from '../../utils/telemetry';

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, type } = useAppTheme();
  const { state, fleetSummaries, selectVehicle } = useFleetStore();
  const { openTripDetail } = useModals();
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  const vehMap = useMemo(
    () => new Map(state.vehicles.map((v) => [v.id, v])),
    [state.vehicles]
  );

  const totals = useMemo(() => {
    const dist = state.trips.reduce((s, t) => s + Math.max(0, t.distance_km), 0);
    const diesel = state.trips.reduce(
      (s, t) => s + Math.max(0, t.diesel_liters),
      0
    );
    const avg = diesel > 0 ? dist / diesel : 0;
    const best = [...fleetSummaries]
      .filter((s) => s.avgMileage > 0)
      .sort((a, b) => b.avgMileage - a.avgMileage)[0];
    return { dist, diesel, avg, best };
  }, [state.trips, fleetSummaries]);

  const chartTrips = useMemo(
    () =>
      [...state.trips]
        .sort((a, b) => a.completed_at.localeCompare(b.completed_at))
        .slice(-10),
    [state.trips]
  );

  const chartGeom = useMemo(() => {
    if (chartTrips.length === 0) return null;
    const w = 340;
    const h = 150;
    const padX = 18;
    const padY = 20;
    const vals = chartTrips.map((t) => t.avg_mileage);
    const minV = Math.max(0, Math.floor((Math.min(...vals) - 0.35) * 10) / 10);
    const maxV = Math.ceil((Math.max(...vals) + 0.35) * 10) / 10;
    const range = Math.max(0.5, maxV - minV);

    const pts = chartTrips.map((t, i) => {
      const x =
        chartTrips.length === 1
          ? w / 2
          : padX + (i / (chartTrips.length - 1)) * (w - padX * 2);
      const y = h - padY - ((t.avg_mileage - minV) / range) * (h - padY * 2);
      return { trip: t, x, y };
    });

    const line = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${h - padY} L ${pts[0].x.toFixed(1)} ${h - padY} Z`;

    return { w, h, padY, pts, line, area };
  }, [chartTrips]);

  const wheelStats = useMemo(() => {
    const map = new Map<
      WheelConfig,
      { config: WheelConfig; dist: number; diesel: number; trucks: number }
    >();
    for (const v of state.vehicles) {
      const cur = map.get(v.wheel_config) ?? {
        config: v.wheel_config,
        dist: 0,
        diesel: 0,
        trucks: 0,
      };
      cur.trucks++;
      map.set(v.wheel_config, cur);
    }
    for (const t of state.trips) {
      const v = vehMap.get(t.vehicle_id);
      if (!v) continue;
      const cur = map.get(v.wheel_config);
      if (!cur) continue;
      cur.dist += t.distance_km;
      cur.diesel += t.diesel_liters;
    }
    return [...map.values()].map((e) => ({
      ...e,
      meta: getWheelConfigMeta(e.config),
      avg: e.diesel > 0 ? e.dist / e.diesel : 0,
    }));
  }, [state.vehicles, state.trips, vehMap]);

  const maxWheelAvg = useMemo(
    () => Math.max(1, ...wheelStats.map((w) => w.avg)),
    [wheelStats]
  );

  const durability = useMemo(() => {
    const orig = state.tire_history.filter((h) => h.tire_type === 'Original');
    const retr = state.tire_history.filter((h) => h.tire_type === 'Retreaded');
    const avgOrig =
      orig.length > 0
        ? orig.reduce((s, h) => s + h.total_km_run, 0) / orig.length
        : 0;
    const avgRetr =
      retr.length > 0
        ? retr.reduce((s, h) => s + h.total_km_run, 0) / retr.length
        : 0;
    const longest = [...state.tire_history].sort(
      (a, b) => b.total_km_run - a.total_km_run
    )[0];
    return {
      origCount: orig.length,
      retrCount: retr.length,
      avgOrig,
      avgRetr,
      longest,
    };
  }, [state.tire_history]);

  const routeStats = useMemo(
    () => computeRouteStats(state.routes, state.trips),
    [state.routes, state.trips]
  );
  const driverStats = useMemo(
    () => computeDriverStats(state.drivers, state.trips),
    [state.drivers, state.trips]
  );
  const maxDriverAvg = useMemo(
    () => Math.max(1, ...driverStats.map((d) => d.avgMileage)),
    [driverStats]
  );

  const activePoint =
    chartGeom?.pts.find((p) => p.trip.id === selectedPointId) ??
    chartGeom?.pts[chartGeom.pts.length - 1];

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
      <ScrollHeader caption="Namakkal Fleet" label="Insights" />

      <View>
        <Text style={[type.label, { color: colors.accent }]}>
          FLEET INTELLIGENCE
        </Text>
        <Text style={[type.display, { marginTop: 2 }]}>
          Insights &amp; Efficiency
        </Text>
      </View>

      {/* Top 2x2 KPIs */}
      <View style={styles.grid2}>
        <Card style={styles.kpiCard}>
          <Text style={type.caption}>Fleet Average</Text>
          <Text style={[type.title, { color: colors.accent, marginTop: 4 }]}>
            {formatMileage(totals.avg)}
          </Text>
        </Card>
        <Card style={styles.kpiCard}>
          <Text style={type.caption}>Total Distance</Text>
          <Text style={[type.title, { marginTop: 4 }]}>
            {formatKm(totals.dist)}
          </Text>
        </Card>
        <Card style={styles.kpiCard}>
          <Text style={type.caption}>Total Diesel</Text>
          <Text style={[type.title, { marginTop: 4 }]}>
            {formatIndianNumber(totals.diesel)} L
          </Text>
        </Card>
        <Pressable
          onPress={() => {
            if (totals.best) {
              selectVehicle(totals.best.vehicle.id);
              router.navigate('/chassis');
            }
          }}
          style={[
            styles.kpiCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              borderWidth: 1,
              borderRadius: radius.xl,
              padding: space.lg,
            },
          ]}
        >
          <Text style={type.caption}>Best Lorry</Text>
          <Text style={[type.title, { color: colors.present, marginTop: 4 }]}>
            {totals.best ? formatMileage(totals.best.avgMileage) : '—'}
          </Text>
          <Text style={type.caption} numberOfLines={1}>
            {totals.best?.vehicle.reg_number ?? '—'}
          </Text>
        </Pressable>
      </View>

      {/* SVG Mileage Trend Graph */}
      <Card style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={type.subtitle}>Fuel Mileage Trend (km/L)</Text>
          {activePoint && (
            <Pressable
              onPress={() => openTripDetail(activePoint.trip)}
              style={[styles.pill, { backgroundColor: colors.accentSoft }]}
            >
              <Text style={[type.caption, { color: colors.accentStrong }]}>
                {formatMileage(activePoint.trip.avg_mileage)} ·{' '}
                {formatShortDate(activePoint.trip.completed_at)}
              </Text>
            </Pressable>
          )}
        </View>

        {chartGeom ? (
          <Svg width="100%" height={150} viewBox={`0 0 ${chartGeom.w} ${chartGeom.h}`}>
            <Defs>
              <SvgLinearGradient id="areaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor={colors.accent} stopOpacity="0.35" />
                <Stop offset="100%" stopColor={colors.accent} stopOpacity="0" />
              </SvgLinearGradient>
            </Defs>
            {[0.25, 0.5, 0.75].map((r) => (
              <Line
                key={r}
                x1={14}
                y1={chartGeom.padY + r * (chartGeom.h - chartGeom.padY * 2)}
                x2={chartGeom.w - 14}
                y2={chartGeom.padY + r * (chartGeom.h - chartGeom.padY * 2)}
                stroke={colors.line}
                strokeDasharray="4 4"
              />
            ))}
            <Path d={chartGeom.area} fill="url(#areaGrad)" />
            <Path
              d={chartGeom.line}
              fill="none"
              stroke={colors.accent}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            {chartGeom.pts.map((pt) => {
              const active = activePoint?.trip.id === pt.trip.id;
              return (
                <Circle
                  key={pt.trip.id}
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 6 : 4}
                  fill={active ? colors.accentStrong : colors.surface}
                  stroke={colors.accent}
                  strokeWidth={2}
                  {...(Platform.OS === 'web'
                    ? ({
                        onClick: () => {
                          setSelectedPointId(pt.trip.id);
                          openTripDetail(pt.trip);
                        },
                      } as object)
                    : {
                        onPress: () => {
                          setSelectedPointId(pt.trip.id);
                          openTripDetail(pt.trip);
                        },
                      })}
                />
              );
            })}
          </Svg>
        ) : (
          <Text style={type.bodyMuted}>Log trips to see mileage trend.</Text>
        )}
      </Card>

      {/* Axle Class Mileage */}
      <Card style={{ gap: 10 }}>
        <Text style={type.subtitle}>Mileage by Wheel Layout</Text>
        {wheelStats.map((w) => (
          <View key={w.config} style={{ gap: 4 }}>
            <View style={styles.rowBetween}>
              <Text style={type.label}>
                {w.meta.label} ({w.trucks})
              </Text>
              <Text style={[type.number, { color: colors.accent }]}>
                {w.avg > 0 ? formatMileage(w.avg) : '—'}
              </Text>
            </View>
            <AnimatedBar
              progress={w.avg / maxWheelAvg}
              color={colors.accent}
              height={7}
            />
          </View>
        ))}
      </Card>

      {/* Original vs Retreaded Tire Life */}
      <Card style={{ gap: 10 }}>
        <Text style={type.subtitle}>Original vs. Retreaded Tire Life</Text>
        <View style={styles.rowGap}>
          <View
            style={[
              styles.durBox,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
            ]}
          >
            <Text style={type.caption}>Original Avg</Text>
            <Text style={[type.title, { color: colors.present }]}>
              {durability.avgOrig > 0 ? formatKm(durability.avgOrig) : '—'}
            </Text>
            <Text style={type.caption}>{durability.origCount} archived</Text>
          </View>
          <View
            style={[
              styles.durBox,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
            ]}
          >
            <Text style={type.caption}>Retreaded Avg</Text>
            <Text style={[type.title, { color: colors.accent }]}>
              {durability.avgRetr > 0 ? formatKm(durability.avgRetr) : '—'}
            </Text>
            <Text style={type.caption}>{durability.retrCount} archived</Text>
          </View>
        </View>
        {durability.longest && (
          <View
            style={[
              styles.bestTire,
              { backgroundColor: colors.presentSoft, borderColor: colors.line },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[type.label, { color: colors.present }]}>
                Longest Lasting Tire
              </Text>
              <Text style={type.caption}>
                {durability.longest.tire_type} · {durability.longest.brand}
              </Text>
            </View>
            <Text style={[type.number, { color: colors.present }]}>
              {formatKm(durability.longest.total_km_run)}
            </Text>
          </View>
        )}
      </Card>

      {/* Route Benchmarks */}
      <Card style={{ gap: 10 }}>
        <Text style={type.subtitle}>Route Benchmark Performance</Text>
        {routeStats.map((rs) => (
          <View
            key={rs.route.id}
            style={[
              styles.routeRow,
              { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[type.subtitle, { fontSize: 12 }]} numberOfLines={1}>
                {rs.route.name}
              </Text>
              <Text style={type.caption}>
                Target {formatMileage(rs.route.target_mileage_kml)} ·{' '}
                {rs.tripCount} {rs.tripCount === 1 ? 'trip' : 'trips'}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={type.number}>
                {rs.avgMileage > 0 ? formatMileage(rs.avgMileage) : '—'}
              </Text>
              {rs.avgMileage > 0 && (
                <Text
                  style={[
                    type.caption,
                    {
                      color:
                        rs.varianceFromTarget >= 0
                          ? colors.present
                          : colors.absent,
                    },
                  ]}
                >
                  {rs.varianceFromTarget >= 0 ? '+' : ''}
                  {rs.varianceFromTarget.toFixed(2)}
                </Text>
              )}
            </View>
          </View>
        ))}
      </Card>

      {/* Driver Rankings */}
      <Card style={{ gap: 10 }}>
        <Text style={type.subtitle}>Driver Fuel Efficiency</Text>
        {driverStats.map((ds, idx) => (
          <View key={ds.driver.id} style={{ gap: 4 }}>
            <View style={styles.rowBetween}>
              <Text style={[type.subtitle, { fontSize: 13 }]}>
                #{idx + 1} {ds.driver.name}
              </Text>
              <Text style={[type.number, { color: colors.present }]}>
                {formatMileage(ds.avgMileage)}
              </Text>
            </View>
            <AnimatedBar
              progress={ds.avgMileage / maxDriverAvg}
              color={colors.present}
              height={7}
            />
            <Text style={type.caption}>
              {ds.tripCount} trips · {formatKm(ds.totalDistanceKm)} · Best{' '}
              {formatMileage(ds.bestMileage)}
            </Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.4%',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  durBox: {
    flex: 1,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  bestTire: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 8,
  },
});
