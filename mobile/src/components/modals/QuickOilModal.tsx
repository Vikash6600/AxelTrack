import { validDate } from '../../utils/fleetSync';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useState } from 'react';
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
import { formatKm, todayIsoDate } from '../../utils/format';
import {
  computeOilTelemetry,
  getOilHealthLabel,
  OIL_SERVICE_META,
} from '../../utils/telemetry';

export const QuickOilModal: React.FC = () => {
  const { colors, type } = useAppTheme();
  const { state, selectedVehicle, logOilService } = useFleetStore();
  const { quickOilOpen, closeQuickOil } = useModals();

  const vehicleOils = selectedVehicle
    ? state.oil_services.filter((o) => o.vehicle_id === selectedVehicle.id)
    : [];

  const [selectedServiceId, setSelectedServiceId] = useState(() => {
    const odo = selectedVehicle?.current_odometer ?? 0;
    return [...vehicleOils].sort((a,b) =>
      computeOilTelemetry(b, odo).percentUsed - computeOilTelemetry(a, odo).percentUsed
    )[0]?.id ?? '';
  });
  const [changedOdo, setChangedOdo] = useState(String(selectedVehicle?.current_odometer ?? ''));
  const [error, setError] = useState('');
  const [changedDate, setChangedDate] = useState(todayIsoDate());
  const [brandNote, setBrandNote] = useState('');


  if (!quickOilOpen || !selectedVehicle) return null;

  const handleSave = () => {
    if (!validDate(changedDate)) return setError('Enter a valid service date (YYYY-MM-DD).');
    const odo = changedOdo.trim() ? Number(changedOdo) : NaN;
    if (!selectedServiceId || !Number.isSafeInteger(odo) || odo < 0) return setError('Enter a valid odometer in whole kilometres.');
    logOilService({
      serviceId: selectedServiceId,
      changed_odo: odo,
      changed_date: changedDate,
      brand_note: brandNote.trim() || undefined,
    });
    closeQuickOil();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={closeQuickOil}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
                style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}
              >
                <MaterialCommunityIcons
                  name="oil"
                  size={18}
                  color={colors.accent}
                />
              </View>
              <View>
                <Text style={type.subtitle}>Log Oil / Grease Service</Text>
                <Text style={type.caption}>
                  {selectedVehicle.reg_number} ·{' '}
                  {formatKm(selectedVehicle.current_odometer)}
                </Text>
              </View>
            </View>
            <Pressable onPress={closeQuickOil} hitSlop={10}>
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
            <View style={styles.grid}>
              {vehicleOils.map((svc) => {
                const meta = OIL_SERVICE_META[svc.service_type];
                const tel = computeOilTelemetry(
                  svc,
                  selectedVehicle.current_odometer
                );
                const active = svc.id === selectedServiceId;
                return (
                  <Pressable
                    key={svc.id}
                    onPress={() => setSelectedServiceId(svc.id)}
                    style={[
                      styles.gridItem,
                      {
                        backgroundColor: active
                          ? colors.accentSoft
                          : colors.surface,
                        borderColor: active ? colors.accent : colors.line,
                        borderWidth: active ? 2 : 1.2,
                      },
                    ]}
                  >
                    <View style={styles.oilHeader}>
                      <Text
                        style={[
                          type.subtitle,
                          {
                            fontSize: 13,
                            color: active ? colors.accentStrong : colors.ink,
                          },
                        ]}
                      >
                        {meta.shortLabel}
                      </Text>
                      <MaterialCommunityIcons
                        name={active ? 'check-circle' : 'circle-outline'}
                        size={15}
                        color={active ? colors.accent : colors.inkFaint}
                      />
                    </View>
                    <Text
                      style={[
                        type.caption,
                        {
                          marginTop: 3,
                          color: active ? colors.accentStrong : colors.inkMuted,
                        },
                      ]}
                    >
                      {Math.round(tel.percentUsed)}% ·{' '}
                      {getOilHealthLabel(tel.health)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.rowGap}>
              <View style={styles.flex1}>
                <Text style={[type.label, { marginBottom: 6 }]}>
                  Odometer (km)
                </Text>
                <TextInput
                  value={changedOdo}
                  onChangeText={setChangedOdo}
                  keyboardType="numeric"
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
              <View style={styles.flex1}>
                <Text style={[type.label, { marginBottom: 6 }]}>
                  Date (YYYY-MM-DD)
                </Text>
                <TextInput
                  value={changedDate}
                  onChangeText={setChangedDate}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
            </View>

            <View>
              <Text style={[type.label, { marginBottom: 6 }]}>
                Oil Grade / Bay Note (optional)
              </Text>
              <TextInput
                value={brandNote}
                onChangeText={setBrandNote}
                placeholder="e.g. Castrol Vecton 15W-40 + Filters"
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
            </View>

            {!!error && <Text style={{ color: colors.absent }}>{error}</Text>}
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
                Save Service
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gridItem: {
    width: '48.5%',
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  oilHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: fonts.medium,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: radius.lg,
  },
});
