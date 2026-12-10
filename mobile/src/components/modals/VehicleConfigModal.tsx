import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFleetStore } from '../../store/useFleetStore';
import { useModals } from '../../store/useModals';
import type { Vehicle, WheelConfig } from '../../types/fleet';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import { WHEEL_CONFIG_OPTIONS } from '../../utils/axleLayouts';

const STATUS_OPTIONS: Vehicle['status'][] = [
  'Service Bay',
  'On Trip',
  'Idle / Handover',
];

export const VehicleConfigModal: React.FC = () => {
  const { colors, type } = useAppTheme();
  const { selectedVehicle, addVehicle, updateVehicle } = useFleetStore();
  const { vehicleModalMode, closeVehicleModal } = useModals();

  const [regNumber, setRegNumber] = useState('');
  const [modelName, setModelName] = useState('');
  const [wheelConfig, setWheelConfig] = useState<WheelConfig>('12');
  const [odometer, setOdometer] = useState('125000');
  const [activeRoute, setActiveRoute] = useState('Namakkal → Delhi → Namakkal');
  const [status, setStatus] = useState<Vehicle['status']>('Service Bay');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (vehicleModalMode === 'edit' && selectedVehicle) {
      setRegNumber(selectedVehicle.reg_number);
      setModelName(selectedVehicle.model_name ?? '');
      setWheelConfig(selectedVehicle.wheel_config);
      setOdometer(String(selectedVehicle.current_odometer));
      setActiveRoute(selectedVehicle.active_route);
      setStatus(selectedVehicle.status);
      setError(null);
    } else if (vehicleModalMode === 'add') {
      setRegNumber('');
      setModelName('');
      setWheelConfig('12');
      setOdometer('125000');
      setActiveRoute('Namakkal → Delhi → Namakkal');
      setStatus('Service Bay');
      setError(null);
    }
  }, [vehicleModalMode, selectedVehicle]);

  if (!vehicleModalMode) return null;

  const handleSave = () => {
    if (!regNumber.trim()) {
      setError('Registration number is required.');
      return;
    }
    const odoNum = Number(odometer);
    if (!Number.isFinite(odoNum) || odoNum < 0) {
      setError('Enter a valid non-negative odometer.');
      return;
    }
    const payload = {
      reg_number: regNumber.trim().toUpperCase(),
      wheel_config: wheelConfig,
      current_odometer: odoNum,
      active_route: activeRoute.trim() || 'Namakkal Yard',
      status,
      model_name: modelName.trim() || undefined,
    };
    if (vehicleModalMode === 'add') {
      addVehicle(payload);
    } else if (selectedVehicle) {
      updateVehicle(selectedVehicle.id, payload);
    }
    closeVehicleModal();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={closeVehicleModal}>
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
                  name="truck-outline"
                  size={18}
                  color={colors.accent}
                />
              </View>
              <View>
                <Text style={type.subtitle}>
                  {vehicleModalMode === 'add'
                    ? 'Add New Lorry'
                    : 'Configure Lorry & Axles'}
                </Text>
                <Text style={type.caption}>
                  Select wheel layout (10W / 12W / 14W / 16W)
                </Text>
              </View>
            </View>
            <Pressable onPress={closeVehicleModal} hitSlop={10}>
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
            <View style={styles.rowGap}>
              <View style={styles.flex1}>
                <Text style={[type.label, { marginBottom: 6 }]}>
                  Registration No.
                </Text>
                <TextInput
                  value={regNumber}
                  onChangeText={setRegNumber}
                  autoCapitalize="characters"
                  placeholder="TN 28 CX 8840"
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
              <View style={styles.flex1}>
                <Text style={[type.label, { marginBottom: 6 }]}>Model</Text>
                <TextInput
                  value={modelName}
                  onChangeText={setModelName}
                  placeholder="Ashok Leyland 4220"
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
            </View>

            <View>
              <Text style={[type.label, { marginBottom: 6 }]}>
                Wheel Layout
              </Text>
              <View style={{ gap: 8 }}>
                {WHEEL_CONFIG_OPTIONS.map((opt) => {
                  const active = wheelConfig === opt.config;
                  return (
                    <Pressable
                      key={opt.config}
                      onPress={() => setWheelConfig(opt.config)}
                      style={[
                        styles.wheelOpt,
                        {
                          backgroundColor: active
                            ? colors.accentSoft
                            : colors.surface,
                          borderColor: active ? colors.accent : colors.line,
                          borderWidth: active ? 2 : 1.2,
                        },
                      ]}
                    >
                      <View style={styles.rowBetween}>
                        <Text
                          style={[
                            type.subtitle,
                            {
                              fontSize: 13,
                              color: active ? colors.accentStrong : colors.ink,
                            },
                          ]}
                        >
                          {opt.label}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text
                            style={[
                              type.number,
                              {
                                fontSize: 11,
                                color: active ? colors.accentStrong : colors.inkMuted,
                              },
                            ]}
                          >
                            {opt.badge}
                          </Text>
                          <MaterialCommunityIcons
                            name={active ? 'check-circle' : 'circle-outline'}
                            size={15}
                            color={active ? colors.accent : colors.inkFaint}
                          />
                        </View>
                      </View>
                      <Text
                        style={[
                          type.caption,
                          { color: active ? colors.accentStrong : colors.inkMuted },
                        ]}
                      >
                        {opt.summary}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.rowGap}>
              <View style={styles.flex1}>
                <Text style={[type.label, { marginBottom: 6 }]}>
                  Master Odo (km)
                </Text>
                <TextInput
                  value={odometer}
                  onChangeText={setOdometer}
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
                <Text style={[type.label, { marginBottom: 6 }]}>Status</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {STATUS_OPTIONS.map((st) => {
                    const active = status === st;
                    return (
                      <Pressable
                        key={st}
                        onPress={() => setStatus(st)}
                        style={[
                          styles.statusChip,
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
                          {st}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>

            <View>
              <Text style={[type.label, { marginBottom: 6 }]}>
                Active Route
              </Text>
              <TextInput
                value={activeRoute}
                onChangeText={setActiveRoute}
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

            {error && (
              <Text style={{ color: colors.absent, fontSize: 12 }}>{error}</Text>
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
                {vehicleModalMode === 'add'
                  ? 'Create Lorry'
                  : 'Apply Configuration'}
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
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  wheelOpt: {
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: radius.md,
    borderWidth: 1,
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
