import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFleetStore } from '../../store/useFleetStore';
import { useModals } from '../../store/useModals';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  todayIsoDate,
} from '../../utils/format';
import { computeTripBenchmarkStatus } from '../../utils/telemetry';

export const QuickTripModal: React.FC = () => {
  const { colors, type } = useAppTheme();
  const { state, selectedVehicle, logTrip } = useFleetStore();
  const { quickTripOpen, closeQuickTrip } = useModals();

  const [vehicleId, setVehicleId] = useState(selectedVehicle?.id ?? '');
  const [driverMode, setDriverMode] = useState<'existing' | 'new'>('existing');
  const [driverId, setDriverId] = useState(state.drivers[0]?.id ?? '');
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState(
    state.routes[0]?.id ?? 'custom'
  );
  const [customRoute, setCustomRoute] = useState('');
  const [startOdo, setStartOdo] = useState('');
  const [endOdo, setEndOdo] = useState('');
  const [dieselLiters, setDieselLiters] = useState('');
  const [completedAt, setCompletedAt] = useState(todayIsoDate());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const activeVehicle =
    state.vehicles.find((v) => v.id === vehicleId) ?? selectedVehicle;

  useEffect(() => {
    if (quickTripOpen && selectedVehicle) {
      setVehicleId(selectedVehicle.id);
      setStartOdo(String(selectedVehicle.current_odometer));
      setEndOdo('');
      setDieselLiters('');
      setCompletedAt(todayIsoDate());
      setNotes('');
      setError(null);
      const matched = state.routes.find(
        (r) => r.name === selectedVehicle.active_route
      );
      setSelectedRouteId(matched?.id ?? state.routes[0]?.id ?? 'custom');
      setCustomRoute(selectedVehicle.active_route);
      if (!driverId && state.drivers[0]) setDriverId(state.drivers[0].id);
    }
  }, [quickTripOpen, selectedVehicle, state.routes, state.drivers]);

  const activeRouteObj = state.routes.find((r) => r.id === selectedRouteId);
  const routeName =
    selectedRouteId === 'custom'
      ? customRoute
      : activeRouteObj?.name ?? activeVehicle?.active_route ?? '';

  const startNum = Number(startOdo);
  const endNum = Number(endOdo);
  const dieselNum = Number(dieselLiters);
  const validPreview =
    Number.isFinite(startNum) &&
    Number.isFinite(endNum) &&
    endNum > startNum &&
    Number.isFinite(dieselNum) &&
    dieselNum > 0;
  const previewDist = validPreview ? endNum - startNum : 0;
  const previewMileage = validPreview ? previewDist / dieselNum : 0;

  const benchmark = useMemo(() => {
    if (!validPreview) return null;
    return computeTripBenchmarkStatus(
      {
        avg_mileage: previewMileage,
        route_id: selectedRouteId !== 'custom' ? selectedRouteId : undefined,
        route: routeName,
      },
      state.routes
    );
  }, [validPreview, previewMileage, selectedRouteId, routeName, state.routes]);

  const handleSave = () => {
    if (!activeVehicle) return;
    setError(null);
    const res = logTrip({
      vehicle_id: activeVehicle.id,
      driver_id: driverMode === 'existing' ? driverId : undefined,
      new_driver_name: driverMode === 'new' ? newDriverName : undefined,
      new_driver_phone: driverMode === 'new' ? newDriverPhone : undefined,
      route_id: selectedRouteId !== 'custom' ? selectedRouteId : undefined,
      route: routeName,
      start_odo: Number(startOdo),
      end_odo: Number(endOdo),
      diesel_liters: Number(dieselLiters),
      completed_at: completedAt || todayIsoDate(),
      notes: notes.trim() || undefined,
    });
    if (!res.ok) {
      setError(res.error ?? 'Unable to record trip.');
      return;
    }
    closeQuickTrip();
  };

  if (!quickTripOpen || !activeVehicle) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={closeQuickTrip}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: colors.line }]}>
            <View style={styles.headerLeft}>
              <View
                style={[styles.iconBox, { backgroundColor: colors.accent }]}
              >
                <MaterialCommunityIcons
                  name="routes"
                  size={18}
                  color={colors.onAccent}
                />
              </View>
              <View>
                <Text style={type.subtitle}>Log Completed Round Trip</Text>
                <Text style={type.caption}>
                  Auto-updates odometer, tires, oils &amp; diesel register
                </Text>
              </View>
            </View>
            <Pressable onPress={closeQuickTrip} hitSlop={10}>
              <MaterialCommunityIcons
                name="close"
                size={22}
                color={colors.inkMuted}
              />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={{ gap: space.md, paddingBottom: 24 }}
            keyboardShouldPersistTaps="handled"
          >
            {/* Lorry Pills */}
            <View>
              <Text style={[type.label, styles.fieldLabel]}>Select Lorry</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {state.vehicles.map((v) => {
                  const active = v.id === activeVehicle.id;
                  return (
                    <Pressable
                      key={v.id}
                      onPress={() => {
                        setVehicleId(v.id);
                        setStartOdo(String(v.current_odometer));
                      }}
                      style={[
                        styles.chip,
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
                          type.number,
                          {
                            fontSize: 12,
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
            </View>

            {/* Driver Selection */}
            <View>
              <View style={styles.rowBetween}>
                <Text style={[type.label, styles.fieldLabel]}>
                  Handover Driver
                </Text>
                <Pressable
                  onPress={() =>
                    setDriverMode((m) =>
                      m === 'existing' ? 'new' : 'existing'
                    )
                  }
                >
                  <Text style={[type.label, { color: colors.accent }]}>
                    {driverMode === 'existing' ? '+ Add New Driver' : 'Select Existing'}
                  </Text>
                </Pressable>
              </View>

              {driverMode === 'existing' ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {state.drivers.map((d) => {
                    const active = d.id === driverId;
                    return (
                      <Pressable
                        key={d.id}
                        onPress={() => setDriverId(d.id)}
                        style={[
                          styles.chip,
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
                            type.label,
                            {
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
              ) : (
                <View style={styles.rowGap}>
                  <TextInput
                    value={newDriverName}
                    onChangeText={setNewDriverName}
                    placeholder="Driver full name"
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
                    value={newDriverPhone}
                    onChangeText={setNewDriverPhone}
                    placeholder="+91 Phone"
                    placeholderTextColor={colors.inkFaint}
                    keyboardType="phone-pad"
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
              )}
            </View>

            {/* Route Master Picker */}
            <View>
              <Text style={[type.label, styles.fieldLabel]}>
                Route (Route Master)
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {state.routes.map((r) => {
                  const active = selectedRouteId === r.id;
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => setSelectedRouteId(r.id)}
                      style={[
                        styles.chip,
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
                        {r.name}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setSelectedRouteId('custom')}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        selectedRouteId === 'custom'
                          ? colors.accent
                          : colors.surface,
                      borderColor:
                        selectedRouteId === 'custom'
                          ? colors.accent
                          : colors.line,
                    },
                  ]}
                >
                  <Text
                    style={[
                      type.caption,
                      {
                        fontFamily:
                          selectedRouteId === 'custom'
                            ? fonts.bold
                            : fonts.semibold,
                        color:
                          selectedRouteId === 'custom'
                            ? colors.onAccent
                            : colors.ink,
                      },
                    ]}
                  >
                    Custom Route...
                  </Text>
                </Pressable>
              </ScrollView>

              {selectedRouteId === 'custom' && (
                <TextInput
                  value={customRoute}
                  onChangeText={setCustomRoute}
                  placeholder="Namakkal → City → Namakkal"
                  placeholderTextColor={colors.inkFaint}
                  style={[
                    styles.input,
                    {
                      marginTop: 8,
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
              )}
            </View>

            {/* Odometers & Diesel */}
            <View style={styles.rowGap}>
              <View style={styles.flex1}>
                <Text style={[type.label, styles.fieldLabel]}>
                  Starting Odo (km)
                </Text>
                <TextInput
                  value={startOdo}
                  onChangeText={setStartOdo}
                  keyboardType="numeric"
                  style={[
                    styles.input,
                    styles.monoInput,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
              <View style={styles.flex1}>
                <Text style={[type.label, styles.fieldLabel]}>
                  Closing Odo (km)
                </Text>
                <TextInput
                  value={endOdo}
                  onChangeText={setEndOdo}
                  keyboardType="numeric"
                  placeholder={`> ${formatIndianNumber(
                    activeVehicle.current_odometer
                  )}`}
                  placeholderTextColor={colors.inkFaint}
                  style={[
                    styles.input,
                    styles.monoInput,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.rowGap}>
              <View style={styles.flex1}>
                <Text style={[type.label, styles.fieldLabel]}>
                  Diesel Filled (L)
                </Text>
                <TextInput
                  value={dieselLiters}
                  onChangeText={setDieselLiters}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 920"
                  placeholderTextColor={colors.inkFaint}
                  style={[
                    styles.input,
                    styles.monoInput,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
              <View style={styles.flex1}>
                <Text style={[type.label, styles.fieldLabel]}>
                  Date (YYYY-MM-DD)
                </Text>
                <TextInput
                  value={completedAt}
                  onChangeText={setCompletedAt}
                  style={[
                    styles.input,
                    styles.monoInput,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
            </View>

            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional handover note..."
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

            {validPreview && (
              <View
                style={[
                  styles.previewBox,
                  {
                    backgroundColor: colors.presentSoft,
                    borderColor: colors.line,
                  },
                ]}
              >
                <Text style={[type.number, { color: colors.ink }]}>
                  {formatKm(previewDist)}
                </Text>
                <Text style={[type.number, { color: colors.present }]}>
                  {formatMileage(previewMileage)}
                  {benchmark && benchmark.status !== 'none'
                    ? ` (${benchmark.label})`
                    : ''}
                </Text>
              </View>
            )}

            {error && (
              <View
                style={[
                  styles.previewBox,
                  {
                    backgroundColor: colors.absentSoft,
                    borderColor: colors.line,
                  },
                ]}
              >
                <Text style={[type.body, { color: colors.absent, fontSize: 12 }]}>
                  {error}
                </Text>
              </View>
            )}

            <Pressable
              onPress={handleSave}
              style={[styles.submitBtn, { backgroundColor: colors.accent }]}
            >
              <MaterialCommunityIcons
                name="check-circle-outline"
                size={18}
                color={colors.onAccent}
              />
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 14,
                  color: colors.onAccent,
                }}
              >
                Save Trip &amp; Sync Odometer
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: space.lg,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
  },
  fieldLabel: {
    marginBottom: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
    minWidth: 0,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  input: {
    minWidth: 0,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: fonts.medium,
  },
  monoInput: {
    fontVariant: ['tabular-nums'],
    fontFamily: fonts.semibold,
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: radius.lg,
    marginTop: 4,
  },
});
