import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFleetStore } from '../../store/useFleetStore';
import { useModals } from '../../store/useModals';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import { getWheelConfigMeta } from '../../utils/axleLayouts';
import {
  formatIndianNumber,
  formatKm,
  formatMileage,
  formatShortDate,
} from '../../utils/format';
import { computeTripBenchmarkStatus } from '../../utils/telemetry';

export const TripDetailModal: React.FC = () => {
  const { colors, type } = useAppTheme();
  const { state } = useFleetStore();
  const { tripDetail, closeTripDetail } = useModals();

  if (!tripDetail) return null;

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
    <Modal visible transparent animationType="slide" onRequestClose={closeTripDetail}>
      <View style={styles.backdrop}>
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
                <Text style={type.subtitle}>Trip Handover Details</Text>
                <Text style={type.caption} numberOfLines={1}>
                  {tripDetail.route}
                </Text>
              </View>
            </View>
            <Pressable onPress={closeTripDetail} hitSlop={10}>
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
          >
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
                  {formatIndianNumber(tripDetail.diesel_liters)} L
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

            <Pressable
              onPress={closeTripDetail}
              style={[styles.closeBtn, { backgroundColor: colors.accent }]}
            >
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 14,
                  color: colors.onAccent,
                }}
              >
                Close Details
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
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
  closeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: radius.lg,
  },
});
