import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollHeader } from '../../components/shell/ScrollHeader';
import { useFleetStore } from '../../store/useFleetStore';
import { useModals } from '../../store/useModals';
import { Card } from '../../ui/components/primitives';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  formatShortDate,
} from '../../utils/format';
import { computeTripBenchmarkStatus } from '../../utils/telemetry';

export default function TripsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, type } = useAppTheme();
  const { state, selectedVehicle } = useFleetStore();
  const { openQuickTrip, openTripDetail } = useModals();

  const [vehicleFilter, setVehicleFilter] = useState<string>('all');
  const [driverFilter, setDriverFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const vehMap = useMemo(
    () => new Map(state.vehicles.map((v) => [v.id, v])),
    [state.vehicles]
  );
  const drvMap = useMemo(
    () => new Map(state.drivers.map((d) => [d.id, d])),
    [state.drivers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.trips.filter((t) => {
      if (vehicleFilter !== 'all' && t.vehicle_id !== vehicleFilter) {
        return false;
      }
      if (driverFilter !== 'all' && t.driver_id !== driverFilter) {
        return false;
      }
      if (!q) return true;
      const v = vehMap.get(t.vehicle_id);
      const d = drvMap.get(t.driver_id);
      return (
        t.route.toLowerCase().includes(q) ||
        (v?.reg_number.toLowerCase().includes(q) ?? false) ||
        (d?.name.toLowerCase().includes(q) ?? false) ||
        (t.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.trips, vehicleFilter, driverFilter, search, vehMap, drvMap]);

  const totals = useMemo(() => {
    const dist = filtered.reduce((s, t) => s + Math.max(0, t.distance_km), 0);
    const diesel = filtered.reduce((s, t) => s + Math.max(0, t.diesel_liters), 0);
    return {
      count: filtered.length,
      dist,
      diesel,
      avg: diesel > 0 ? dist / diesel : 0,
    };
  }, [filtered]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        padding: space.lg,
        paddingBottom: insets.bottom + 112,
        gap: space.md,
      }}
      showsVerticalScrollIndicator={false}
    >
      <ScrollHeader
        caption="Namakkal Fleet"
        label={`${totals.count} Handovers`}
      />

      <View style={styles.rowBetween}>
        <View>
          <Text style={type.display}>Diesel &amp; Trips</Text>
          <Text style={type.caption}>
            Full-tank handover ledger (liters &amp; km/L)
          </Text>
        </View>
        <Pressable
          onPress={openQuickTrip}
          style={[styles.addBtn, { backgroundColor: colors.accent }]}
        >
          <MaterialCommunityIcons
            name="plus"
            size={16}
            color={colors.onAccent}
          />
          <Text
            style={{
              fontFamily: fonts.bold,
              fontSize: 12,
              color: colors.onAccent,
            }}
          >
            Log Trip
          </Text>
        </Pressable>
      </View>

      {/* Summary 2x2 */}
      <View style={styles.grid2}>
        <Card style={styles.kpiBox}>
          <Text style={type.caption}>Trips</Text>
          <Text style={[type.title, { marginTop: 2 }]}>{totals.count}</Text>
        </Card>
        <Card style={styles.kpiBox}>
          <Text style={type.caption}>Distance</Text>
          <Text style={[type.title, { marginTop: 2 }]}>
            {formatKm(totals.dist)}
          </Text>
        </Card>
        <Card style={styles.kpiBox}>
          <Text style={type.caption}>Diesel Filled</Text>
          <Text style={[type.title, { marginTop: 2 }]}>
            {formatIndianNumber(totals.diesel)} L
          </Text>
        </Card>
        <Card
          style={[
            styles.kpiBox,
            { backgroundColor: colors.presentSoft, borderColor: colors.line },
          ]}
        >
          <Text style={[type.caption, { color: colors.present }]}>
            Average Mileage
          </Text>
          <Text style={[type.title, { color: colors.present, marginTop: 2 }]}>
            {formatMileage(totals.avg)}
          </Text>
        </Card>
      </View>

      {/* Search & Scope */}
      <Card style={{ gap: 10 }}>
        <View style={styles.searchWrap}>
          <MaterialCommunityIcons
            name="magnify"
            size={18}
            color={colors.inkMuted}
          />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search lorry, driver, route..."
            placeholderTextColor={colors.inkFaint}
            style={[styles.searchInput, { color: colors.ink }]}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          <Pressable
            onPress={() => setVehicleFilter('all')}
            style={[
              styles.filterChip,
              {
                backgroundColor:
                  vehicleFilter === 'all' ? colors.accent : colors.surface,
                borderColor:
                  vehicleFilter === 'all' ? colors.accent : colors.line,
              },
            ]}
          >
            <Text
              style={[
                type.caption,
                {
                  fontFamily:
                    vehicleFilter === 'all' ? fonts.bold : fonts.semibold,
                  color:
                    vehicleFilter === 'all' ? colors.onAccent : colors.ink,
                },
              ]}
            >
              All Lorries
            </Text>
          </Pressable>
          {state.vehicles.map((v) => {
            const active = vehicleFilter === v.id;
            return (
              <Pressable
                key={v.id}
                onPress={() => setVehicleFilter(v.id)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.line,
                  },
                ]}
              >
                <Text
                  style={[
                    type.caption,
                    {
                      fontFamily: active ? fonts.bold : fonts.semibold,
                      color: active ? colors.onAccent : colors.ink,
                    },
                  ]}
                >
                  {v.reg_number}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6 }}
        >
          <Pressable
            onPress={() => setDriverFilter('all')}
            style={[
              styles.filterChip,
              {
                backgroundColor:
                  driverFilter === 'all'
                    ? colors.accent
                    : colors.surface,
                borderColor:
                  driverFilter === 'all' ? colors.accent : colors.line,
              },
            ]}
          >
            <Text
              style={[
                type.caption,
                {
                  fontFamily:
                    driverFilter === 'all' ? fonts.bold : fonts.semibold,
                  color:
                    driverFilter === 'all' ? colors.onAccent : colors.ink,
                },
              ]}
            >
              All Drivers
            </Text>
          </Pressable>
          {state.drivers.map((d) => {
            const active = driverFilter === d.id;
            return (
              <Pressable
                key={d.id}
                onPress={() => setDriverFilter(d.id)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active
                      ? colors.accent
                      : colors.surface,
                    borderColor: active ? colors.accent : colors.line,
                  },
                ]}
              >
                <Text
                  style={[
                    type.caption,
                    {
                      fontFamily: active ? fonts.bold : fonts.semibold,
                      color: active ? colors.onAccent : colors.ink,
                    },
                  ]}
                >
                  {d.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Card>

      {/* Trips List */}
      <View style={{ gap: 10 }}>
        {filtered.length === 0 ? (
          <Card>
            <Text style={type.bodyMuted}>
              No handover trips match the current filters.
            </Text>
          </Card>
        ) : (
          filtered.map((trip) => {
            const veh = vehMap.get(trip.vehicle_id);
            const drv = drvMap.get(trip.driver_id);
            const bench = computeTripBenchmarkStatus(trip, state.routes);
            const benchColor =
              bench.status === 'above'
                ? colors.present
                : bench.status === 'low'
                ? colors.absent
                : colors.inkMuted;
            const benchBg =
              bench.status === 'above'
                ? colors.presentSoft
                : bench.status === 'low'
                ? colors.absentSoft
                : colors.surfaceMuted;

            return (
              <Pressable key={trip.id} onPress={() => openTripDetail(trip)}>
                <Card style={{ gap: 8 }}>
                  <View style={styles.rowBetween}>
                    <View
                      style={[
                        styles.regBadge,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.line,
                        },
                      ]}
                    >
                      <Text style={[type.number, { fontSize: 11 }]}>
                        {veh?.reg_number ?? '—'}
                      </Text>
                    </View>
                    <View style={styles.rowCenter}>
                      <View
                        style={[styles.benchChip, { backgroundColor: benchBg }]}
                      >
                        <Text
                          style={{
                            fontFamily: fonts.semibold,
                            fontSize: 10,
                            color: benchColor,
                          }}
                        >
                          {bench.label}
                        </Text>
                      </View>
                      <Text style={[type.number, { color: colors.present }]}>
                        {formatMileage(trip.avg_mileage)}
                      </Text>
                    </View>
                  </View>

                  <Text style={type.subtitle} numberOfLines={1}>
                    {trip.route}
                  </Text>

                  <View style={styles.rowBetween}>
                    <Text style={type.caption}>
                      {drv?.name ?? 'Unknown'} ·{' '}
                      {formatShortDate(trip.completed_at)}
                    </Text>
                    <Text style={[type.number, { fontSize: 12 }]}>
                      {formatKm(trip.distance_km)} ·{' '}
                      {formatIndianNumber(trip.diesel_liters)} L
                    </Text>
                  </View>
                </Card>
              </Pressable>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  grid2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiBox: {
    width: '48.6%',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 4,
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
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  regBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  benchChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
});
