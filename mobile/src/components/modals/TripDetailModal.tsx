import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Keyboard,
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
import { QuickTripForm } from './QuickTripModal';
import { ActionButton } from '../../ui/components/ActionButton';
import { useFleetStore } from '../../store/useFleetStore';
import { useModals } from '../../store/useModals';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import { getWheelConfigMeta } from '../../utils/axleLayouts';
import {
  formatIndianNumber,
  formatLiters,
  formatKm,
  formatMileage,
  formatShortDate,
} from '../../utils/format';
import { calculateTrip } from '../../utils/tripRecords';
import { computeTripBenchmarkStatus } from '../../utils/telemetry';

export const TripDetailModal: React.FC = () => {
  const { colors, type } = useAppTheme();
  const { state, canEditTrips, updateTrip } = useFleetStore();
  const { quickTripOpen, closeQuickTrip, tripDetail, closeTripDetail } = useModals();
  // This sheet mounts once per session and stays mounted through completion and edits.
  const [startedAsNew] = useState(quickTripOpen);
  const finish = () => {
    closeTripDetail();
    if (startedAsNew) router.navigate('/trips');
  };
  const [draft, setDraft] = useState<{ end: string; diesel: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cancelEdit = () => {
    Keyboard.dismiss();
    setDraft(null);
    setError(null);
  };
  const editing = draft && canEditTrips;
  const close = quickTripOpen ? closeQuickTrip : editing ? cancelEdit : closeTripDetail;
  // Keep the same native sheet mounted when a new trip becomes a saved preview.
  if (!tripDetail) {
    return quickTripOpen ? (
      <Modal visible transparent animationType="slide" onRequestClose={close}>
        <QuickTripForm />
      </Modal>
    ) : null;
  }

  const end = Number(draft?.end ?? tripDetail.end_odo);
  const diesel = Number(draft?.diesel ?? tripDetail.diesel_liters);
  const preview = calculateTrip({ ...tripDetail, end_odo: end, diesel_liters: diesel });
  const save = () => {
    if (!editing) return;
    if (!/^\d*\.?\d{0,2}$/.test(draft.diesel.trim())) {
      return setError('Enter diesel in litres with up to two decimal places.');
    }
    const result = updateTrip(tripDetail.id, { end_odo: end, diesel_liters: diesel });
    if (!result.ok) return setError(result.error);
    cancelEdit();
  };
  const inputStyle = [type.body, styles.input, {
    color: colors.ink,
    borderColor: colors.line,
    backgroundColor: colors.surfaceMuted,
  }];

  const vehicle = state.vehicles.find((v) => v.id === tripDetail.vehicle_id);
  const driver = state.drivers.find((d) => d.id === tripDetail.driver_id);
  const benchmark = computeTripBenchmarkStatus(tripDetail, state.routes);
  const wheelMeta = vehicle ? getWheelConfigMeta(vehicle.wheel_config) : null;

  const benchBg =
    benchmark.status === 'above'
      ? colors.presentSoft
      : benchmark.status === 'low'
      ? colors.absentSoft
      : colors.surfaceMuted;
  const benchColor =
    benchmark.status === 'above'
      ? colors.present
      : benchmark.status === 'low'
      ? colors.absent
      : colors.inkMuted;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: colors.line }]}>
            <View style={styles.headerLeft}>
              <View
                style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}
              >
                <MaterialCommunityIcons
                  name="routes"
                  size={18}
                  color={colors.accent}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={type.subtitle}>{editing ? 'Edit trip' : 'Trip preview'}</Text>
                <Text style={type.caption}>
                  {tripDetail.route}
                </Text>
              </View>
            </View>
            {canEditTrips && !draft && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit trip"
                style={styles.iconButton}
                onPress={() => setDraft({ end: String(tripDetail.end_odo), diesel: String(tripDetail.diesel_liters) })}
              >
                <MaterialCommunityIcons name="pencil-outline" size={22} color={colors.accent} />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={editing ? 'Cancel changes' : 'Close trip preview'}
              style={styles.iconButton}
              onPress={close}
            >
              <MaterialCommunityIcons
                name="close"
                size={22}
                color={colors.inkMuted}
              />
            </Pressable>
          </View>

          <ScrollView
            key={editing ? 'edit' : 'preview'}
            keyboardShouldPersistTaps="handled"
            style={styles.body}
            contentContainerStyle={{ gap: space.md, paddingBottom: 24 }}
          >
            {editing && draft ? (
              <>
                <Text style={type.subtitle}>{vehicle?.reg_number} · {driver?.name}</Text>
                <Text style={type.bodyMuted}>Start odometer · {formatKm(tripDetail.start_odo)}</Text>
                <View style={styles.field}>
                  <Text style={type.label}>Closing odometer (km)</Text>
                  <TextInput
                    accessibilityLabel="Closing odometer (km)"
                    value={draft.end}
                    onChangeText={(value) => { setDraft({ ...draft, end: value }); setError(null); }}
                    keyboardType="number-pad"
                    style={inputStyle}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={type.label}>Diesel filled (L)</Text>
                  <TextInput
                    accessibilityLabel="Diesel filled (L)"
                    value={draft.diesel}
                    onChangeText={(value) => { setDraft({ ...draft, diesel: value }); setError(null); }}
                    keyboardType="decimal-pad"
                    style={inputStyle}
                  />
                </View>
                <Text style={type.number} accessibilityLiveRegion="polite">
                  {preview.ok ? formatKm(preview.trip.distance_km) + ' · ' + formatMileage(preview.trip.avg_mileage) : '— km · — km/L'}
                </Text>
                {error && <Text accessibilityRole="alert" style={[type.body, { color: colors.absent }]}>{error}</Text>}
                <ActionButton label="Save changes" icon="check" onPress={save} />
                <ActionButton secondary label="Cancel" onPress={cancelEdit} />
              </>
            ) : (
              <>
                <View style={styles.kpiRow}>
                  <View
                    style={[
                      styles.kpiBox,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
                    ]}
                  >
                    <Text style={type.caption}>Distance</Text>
                    <Text style={[type.number, { marginTop: 4 }]}>
                      {formatKm(tripDetail.distance_km)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.kpiBox,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
                    ]}
                  >
                    <Text style={type.caption}>Diesel</Text>
                    <Text style={[type.number, { marginTop: 4 }]}>
                      {formatLiters(tripDetail.diesel_liters)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.kpiBox,
                      { backgroundColor: colors.presentSoft, borderColor: colors.line },
                    ]}
                  >
                    <Text style={[type.caption, { color: colors.present }]}>
                      Mileage
                    </Text>
                    <Text
                      style={[
                        type.number,
                        { color: colors.present, marginTop: 4 },
                      ]}
                    >
                      {formatMileage(tripDetail.avg_mileage)}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.benchRow,
                    { backgroundColor: benchBg, borderColor: colors.line },
                  ]}
                >
                  <Text style={[type.label, { color: benchColor }]}>
                    {benchmark.label}
                  </Text>
                  {benchmark.targetKml !== null && (
                    <Text style={[type.number, { fontSize: 12, color: benchColor }]}>
                      Target {formatMileage(benchmark.targetKml)}
                    </Text>
                  )}
                </View>

                <View style={styles.grid}>
                  <View
                    style={[
                      styles.metaBox,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
                    ]}
                  >
                    <Text style={type.caption}>Lorry</Text>
                    <Text style={[type.number, { marginTop: 4 }]}>
                      {vehicle?.reg_number ?? '—'}{' '}
                      {wheelMeta ? `· ${wheelMeta.badge}` : ''}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.metaBox,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
                    ]}
                  >
                    <Text style={type.caption}>Driver</Text>
                    <Text style={[type.subtitle, { fontSize: 13, marginTop: 4 }]}>
                      {driver?.name ?? 'Unknown'}
                    </Text>
                    <Text style={type.caption}>{driver?.phone ?? '—'}</Text>
                  </View>
                  <View
                    style={[
                      styles.metaBox,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
                    ]}
                  >
                    <Text style={type.caption}>Odometer</Text>
                    <Text style={[type.number, { fontSize: 12, marginTop: 4 }]}>
                      {formatIndianNumber(tripDetail.start_odo)} →{' '}
                      {formatIndianNumber(tripDetail.end_odo)} km
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.metaBox,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
                    ]}
                  >
                    <Text style={type.caption}>Handover Date</Text>
                    <Text style={[type.number, { fontSize: 12, marginTop: 4 }]}>
                      {formatShortDate(tripDetail.completed_at)}
                    </Text>
                  </View>
                </View>

                {tripDetail.notes ? (
                  <View
                    style={[
                      styles.metaBox,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
                    ]}
                  >
                    <Text style={type.label}>Handover Note</Text>
                    <Text style={[type.bodyMuted, { marginTop: 4 }]}>
                      {tripDetail.notes}
                    </Text>
                  </View>
                ) : null}

                <ActionButton label="Done" onPress={finish} />
              </>
            )}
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
    maxHeight: '85%',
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
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiBox: {
    flex: 1,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  benchRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaBox: {
    width: '48.5%',
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 6 },
  input: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    fontFamily: fonts.semibold,
    fontVariant: ['tabular-nums'],
  },
});
