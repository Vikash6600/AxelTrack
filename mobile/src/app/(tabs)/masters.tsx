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
import { useShell, type MasterSectionTab } from '../../store/useShell';
import { Card } from '../../ui/components/primitives';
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
  formatShortDate,
} from '../../utils/format';
import { computeDriverStats, computeRouteStats } from '../../utils/telemetry';

export default function MastersScreen() {
  const insets = useSafeAreaInsets();
  const { colors, type } = useAppTheme();
  const {
    state,
    fleetSummaries,
    selectVehicle,
    addRoute,
    updateRoute,
    deleteRoute,
    addDriver,
    updateDriver,
  } = useFleetStore();
  const { openVehicleModal } = useModals();
  const { masterSection: subTab, setMasterSection: setSubTab, openManagement } =
    useShell();

  const [showRouteForm, setShowRouteForm] = useState(false);
  const [editRouteId, setEditRouteId] = useState<string | null>(null);
  const [routeName, setRouteName] = useState('');
  const [routeDist, setRouteDist] = useState('3500');
  const [routeTarget, setRouteTarget] = useState('4.00');

  const [showDriverForm, setShowDriverForm] = useState(false);
  const [editDriverId, setEditDriverId] = useState<string | null>(null);
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('+91 ');
  const [historySearch, setHistorySearch] = useState('');

  const filteredTireHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return state.tire_history;
    return state.tire_history.filter((h) => {
      const veh = state.vehicles.find((v) => v.id === h.vehicle_id);
      return (
        h.brand.toLowerCase().includes(q) ||
        h.tire_type.toLowerCase().includes(q) ||
        (veh?.reg_number.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.tire_history, state.vehicles, historySearch]);

  const routeStats = useMemo(
    () => computeRouteStats(state.routes, state.trips),
    [state.routes, state.trips]
  );
  const driverStats = useMemo(
    () => computeDriverStats(state.drivers, state.trips),
    [state.drivers, state.trips]
  );

  const handleSaveRoute = () => {
    if (!routeName.trim()) return;
    const payload = {
      name: routeName.trim(),
      approx_distance_km: Number(routeDist) || 1000,
      target_mileage_kml: Number(routeTarget) || 4.0,
    };
    if (editRouteId) updateRoute(editRouteId, payload);
    else addRoute(payload);
    setShowRouteForm(false);
    setEditRouteId(null);
  };

  const handleSaveDriver = () => {
    if (!driverName.trim()) return;
    if (editDriverId) {
      updateDriver(editDriverId, {
        name: driverName.trim(),
        phone: driverPhone.trim(),
      });
    } else {
      addDriver({ name: driverName.trim(), phone: driverPhone.trim() });
    }
    setShowDriverForm(false);
    setEditDriverId(null);
  };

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
      <ScrollHeader caption="Namakkal Fleet" label="Masters" />

      <View>
        <Text style={type.display}>Fleet Masters</Text>
        <Text style={type.caption}>
          Lorries, routes, drivers &amp; tyre history archive
        </Text>
      </View>

      {/* Segmented Picker */}
      <View
        style={[
          styles.segBar,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}
      >
        {(
          [
            { id: 'lorries', label: 'Lorries' },
            { id: 'routes', label: 'Routes' },
            { id: 'drivers', label: 'Drivers' },
            { id: 'history', label: 'Tyre History' },
          ] as Array<{ id: MasterSectionTab; label: string }>
        ).map((t) => {
          const active = subTab === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => setSubTab(t.id)}
              style={[
                styles.segItem,
                active && { backgroundColor: colors.accent },
              ]}
            >
              <Text
                style={[
                  type.caption,
                  {
                    fontFamily: fonts.bold,
                    color: active ? colors.onAccent : colors.inkMuted,
                  },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* ROUTE MASTER */}
      {subTab === 'routes' && (
        <View style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={type.label}>
              Saved Corridors ({state.routes.length})
            </Text>
            <Pressable
              onPress={() => {
                setEditRouteId(null);
                setRouteName('');
                setRouteDist('3500');
                setRouteTarget('4.00');
                setShowRouteForm((v) => !v);
              }}
              style={[styles.addBtn, { backgroundColor: colors.accent }]}
            >
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 12,
                  color: colors.onAccent,
                }}
              >
                + Add Route
              </Text>
            </Pressable>
          </View>

          {showRouteForm && (
            <Card style={{ gap: 10, borderColor: colors.accent }}>
              <TextInput
                value={routeName}
                onChangeText={setRouteName}
                placeholder="e.g. Namakkal → Bengaluru → Namakkal"
                placeholderTextColor={colors.inkFaint}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.line,
                    color: colors.ink,
                  },
                ]}
              />
              <View style={styles.rowGap}>
                <TextInput
                  value={routeDist}
                  onChangeText={setRouteDist}
                  keyboardType="numeric"
                  placeholder="Approx km"
                  placeholderTextColor={colors.inkFaint}
                  style={[
                    styles.input,
                    styles.flex1,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
                <TextInput
                  value={routeTarget}
                  onChangeText={setRouteTarget}
                  keyboardType="decimal-pad"
                  placeholder="Target km/L"
                  placeholderTextColor={colors.inkFaint}
                  style={[
                    styles.input,
                    styles.flex1,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
              <Pressable
                onPress={handleSaveRoute}
                style={[styles.saveBtn, { backgroundColor: colors.accent }]}
              >
                <Text
                  style={{
                    fontFamily: fonts.bold,
                    fontSize: 13,
                    color: colors.onAccent,
                  }}
                >
                  Save Route
                </Text>
              </Pressable>
            </Card>
          )}

          {routeStats.map((rs) => (
            <Card key={rs.route.id} style={{ gap: 8 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={type.subtitle}>{rs.route.name}</Text>
                  <Text style={type.caption}>
                    Approx {formatKm(rs.route.approx_distance_km)} · Target{' '}
                    <Text style={{ color: colors.accent }}>
                      {formatMileage(rs.route.target_mileage_kml)}
                    </Text>
                  </Text>
                </View>
                <View style={styles.rowGap}>
                  <Pressable
                    onPress={() => {
                      setEditRouteId(rs.route.id);
                      setRouteName(rs.route.name);
                      setRouteDist(String(rs.route.approx_distance_km));
                      setRouteTarget(String(rs.route.target_mileage_kml));
                      setShowRouteForm(true);
                    }}
                  >
                    <MaterialCommunityIcons
                      name="pencil-outline"
                      size={18}
                      color={colors.inkMuted}
                    />
                  </Pressable>
                  <Pressable onPress={() => deleteRoute(rs.route.id)}>
                    <MaterialCommunityIcons
                      name="trash-can-outline"
                      size={18}
                      color={colors.absent}
                    />
                  </Pressable>
                </View>
              </View>
              <View style={styles.rowBetween}>
                <Text style={type.caption}>
                  {rs.tripCount} {rs.tripCount === 1 ? 'trip' : 'trips'} ·{' '}
                  {formatIndianNumber(rs.totalDieselLiters)} L
                </Text>
                <Text style={type.number}>
                  {rs.avgMileage > 0 ? formatMileage(rs.avgMileage) : '—'}
                </Text>
              </View>
            </Card>
          ))}
        </View>
      )}

      {/* DRIVER MASTER */}
      {subTab === 'drivers' && (
        <View style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={type.label}>
              Registered Drivers ({state.drivers.length})
            </Text>
            <Pressable
              onPress={() => {
                setEditDriverId(null);
                setDriverName('');
                setDriverPhone('+91 ');
                setShowDriverForm((v) => !v);
              }}
              style={[styles.addBtn, { backgroundColor: colors.accent }]}
            >
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 12,
                  color: colors.onAccent,
                }}
              >
                + Add Driver
              </Text>
            </Pressable>
          </View>

          {showDriverForm && (
            <Card style={{ gap: 10, borderColor: colors.accent }}>
              <TextInput
                value={driverName}
                onChangeText={setDriverName}
                placeholder="Driver full name"
                placeholderTextColor={colors.inkFaint}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.line,
                    color: colors.ink,
                  },
                ]}
              />
              <TextInput
                value={driverPhone}
                onChangeText={setDriverPhone}
                placeholder="+91 Phone"
                placeholderTextColor={colors.inkFaint}
                keyboardType="phone-pad"
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.line,
                    color: colors.ink,
                  },
                ]}
              />
              <Pressable
                onPress={handleSaveDriver}
                style={[styles.saveBtn, { backgroundColor: colors.accent }]}
              >
                <Text
                  style={{
                    fontFamily: fonts.bold,
                    fontSize: 13,
                    color: colors.onAccent,
                  }}
                >
                  Save Driver
                </Text>
              </Pressable>
            </Card>
          )}

          {driverStats.map((ds, idx) => (
            <Card key={ds.driver.id} style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={type.subtitle}>
                  #{idx + 1} {ds.driver.name}
                </Text>
                <Text style={type.caption}>
                  {ds.driver.phone} · {ds.tripCount} trips ·{' '}
                  {formatIndianNumber(ds.totalDieselLiters)} L
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={[type.number, { color: colors.present }]}>
                  {formatMileage(ds.avgMileage)}
                </Text>
                <Pressable
                  onPress={() => {
                    setEditDriverId(ds.driver.id);
                    setDriverName(ds.driver.name);
                    setDriverPhone(ds.driver.phone);
                    setShowDriverForm(true);
                  }}
                >
                  <Text style={[type.caption, { color: colors.accent }]}>
                    Edit
                  </Text>
                </Pressable>
              </View>
            </Card>
          ))}
        </View>
      )}

      {/* LORRY MASTER */}
      {subTab === 'lorries' && (
        <View style={{ gap: 10 }}>
          <View style={styles.rowBetween}>
            <Text style={type.label}>
              Fleet Matrix ({fleetSummaries.length})
            </Text>
            <Pressable
              onPress={() => openVehicleModal('add')}
              style={[styles.addBtn, { backgroundColor: colors.accent }]}
            >
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 12,
                  color: colors.onAccent,
                }}
              >
                + Add Lorry
              </Text>
            </Pressable>
          </View>

          {fleetSummaries.map((s) => {
            const meta = getWheelConfigMeta(s.vehicle.wheel_config);
            return (
              <Pressable
                key={s.vehicle.id}
                onPress={() => {
                  selectVehicle(s.vehicle.id);
                  openManagement('tyre');
                }}
              >
                <Card style={{ gap: 6 }}>
                  <View style={styles.rowBetween}>
                    <Text style={type.subtitle}>
                      {s.vehicle.reg_number} · {meta.label}
                    </Text>
                    <Text style={type.number}>
                      {formatKm(s.vehicle.current_odometer)}
                    </Text>
                  </View>
                  <Text style={type.caption} numberOfLines={1}>
                    {s.vehicle.active_route}
                  </Text>
                  <View style={styles.rowBetween}>
                    <Text
                      style={[
                        type.caption,
                        {
                          color:
                            s.criticalTires > 0
                              ? colors.absent
                              : s.warningTires > 0
                              ? colors.half
                              : colors.present,
                        },
                      ]}
                    >
                      Tires: {s.criticalTires} Change · {s.warningTires} Soon
                    </Text>
                    <Text style={[type.number, { color: colors.present }]}>
                      {s.avgMileage > 0 ? formatMileage(s.avgMileage) : '—'}
                    </Text>
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* TYRE HISTORY ARCHIVE */}
      {subTab === 'history' && (
        <View style={{ gap: 10 }}>
          <Text style={type.label}>
            Removed Tyres Archive ({filteredTireHistory.length})
          </Text>
          {state.tire_history.length > 0 && (
            <TextInput
              value={historySearch}
              onChangeText={setHistorySearch}
              placeholder="Search brand, Original/Retreaded, or lorry..."
              placeholderTextColor={colors.inkFaint}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.line,
                  color: colors.ink,
                },
              ]}
            />
          )}
          {filteredTireHistory.length === 0 ? (
            <Card>
              <Text style={type.bodyMuted}>
                {state.tire_history.length === 0
                  ? 'No removed tyres archived yet.'
                  : 'No removed tyres match your search.'}
              </Text>
            </Card>
          ) : (
            filteredTireHistory.map((h) => {
              const veh = state.vehicles.find((v) => v.id === h.vehicle_id);
              const pos = state.tire_positions.find(
                (t) => t.id === h.position_id
              );
              const posLabel =
                veh && pos
                  ? formatTirePositionName(veh.wheel_config, pos, false)
                  : h.position_id;

              return (
                <Card key={h.id} style={{ gap: 6 }}>
                  <View style={styles.rowBetween}>
                    <Text style={type.subtitle} numberOfLines={1}>
                      {veh?.reg_number ?? 'Lorry'} · {h.brand}
                    </Text>
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: radius.pill,
                        backgroundColor: colors.accentSoft,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: fonts.bold,
                          fontSize: 10,
                          color: colors.accentStrong,
                        }}
                      >
                        {h.tire_type}
                      </Text>
                    </View>
                  </View>
                  <Text style={type.caption}>{posLabel}</Text>
                  <View style={styles.rowBetween}>
                    <Text style={type.caption}>
                      Removed {formatShortDate(h.removed_date)} ({formatKm(h.fitted_odo)} →{' '}
                      {formatKm(h.removed_odo)})
                    </Text>
                    <Text style={[type.number, { color: colors.present }]}>
                      {formatKm(h.total_km_run)}
                    </Text>
                  </View>
                </Card>
              );
            })
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  segBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 4,
  },
  segItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radius.md,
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
  flex1: { flex: 1, minWidth: 0 },
  addBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.md,
  },
  input: {
    minWidth: 0,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  saveBtn: {
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: radius.md,
  },
});
