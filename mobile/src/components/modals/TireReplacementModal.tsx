import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useEffect, useState } from 'react';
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
import type { TireType } from '../../types/fleet';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import { formatTirePositionName } from '../../utils/axleLayouts';
import { formatKm, todayIsoDate } from '../../utils/format';
import { DEFAULT_TIRE_TARGET_KM } from '../../utils/telemetry';

const BRAND_SUGGESTIONS = [
  'MRF Muscle Lug 295/90R20',
  'Apollo EnduRace RA',
  'Michelin X Multi Z',
  'Bridgestone M772',
  'MRF Cold Retread R1',
];

export const TireReplacementModal: React.FC = () => {
  const { colors, type } = useAppTheme();
  const { selectedVehicle, replaceTires } = useFleetStore();
  const { replaceState, closeReplaceTire } = useModals();

  const [tireType, setTireType] = useState<TireType>('Original');
  const [brand, setBrand] = useState('MRF Muscle Lug 295/90R20');
  const [fittedOdo, setFittedOdo] = useState('');
  const [fittedDate, setFittedDate] = useState(todayIsoDate());
  const [targetKm, setTargetKm] = useState(String(DEFAULT_TIRE_TARGET_KM.Original));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (replaceState && selectedVehicle) {
      setTireType('Original');
      setBrand('MRF Muscle Lug 295/90R20');
      setFittedOdo(String(selectedVehicle.current_odometer));
      setFittedDate(todayIsoDate());
      setTargetKm(String(DEFAULT_TIRE_TARGET_KM.Original));
      setError(null);
    }
  }, [replaceState, selectedVehicle?.current_odometer]);

  if (!replaceState || !selectedVehicle || replaceState.tires.length === 0) return null;

  const primary = replaceState.tires[0];
  const positionLabel = formatTirePositionName(
    selectedVehicle.wheel_config,
    primary,
    replaceState.pairMode && replaceState.tires.length > 1
  );

  const handleTypeSelect = (next: TireType) => {
    setTireType(next);
    setTargetKm(String(DEFAULT_TIRE_TARGET_KM[next]));
    if (next === 'Retreaded' && brand.includes('Muscle Lug')) {
      setBrand('MRF Cold Retread R1');
    } else if (next === 'Original' && brand.includes('Retread')) {
      setBrand('MRF Muscle Lug 295/90R20');
    }
  };

  const handleConfirm = () => {
    const odoNum = Number(fittedOdo);
    const targetNum = Number(targetKm);
    if (!Number.isFinite(odoNum) || odoNum < 0) {
      setError('Enter a valid odometer reading.');
      return;
    }
    if (!Number.isFinite(targetNum) || targetNum < 1000) {
      setError('Target lifespan must be at least 1,000 km.');
      return;
    }
    if (!brand.trim()) {
      setError('Enter a tire brand.');
      return;
    }

    replaceTires({
      vehicleId: selectedVehicle.id,
      positionIds: replaceState.tires.map((t) => t.id),
      tire_type: tireType,
      brand: brand.trim(),
      fitted_odo: odoNum,
      fitted_date: fittedDate || todayIsoDate(),
      target_km: targetNum,
    });
    closeReplaceTire();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={closeReplaceTire}>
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
                  name="tire"
                  size={18}
                  color={colors.accent}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={type.subtitle}>Log Tire Replacement</Text>
                <Text style={type.caption} numberOfLines={1}>
                  {positionLabel}
                </Text>
              </View>
            </View>
            <Pressable onPress={closeReplaceTire} hitSlop={10}>
              <MaterialCommunityIcons
                name="close"
                size={22}
                color={colors.inkMuted}
              />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: space.md, paddingBottom: 24 }}
          >
            <View
              style={[
                styles.notice,
                { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
              ]}
            >
              <Text style={type.bodyMuted}>
                Archiving{' '}
                <Text style={{ color: colors.ink, fontFamily: fonts.semibold }}>
                  {replaceState.tires.length === 2
                    ? 'both tires in this pair'
                    : 'this tire'}
                </Text>{' '}
                to Position History &amp; resetting counter to{' '}
                <Text style={{ color: colors.present, fontFamily: fonts.bold }}>
                  0 km
                </Text>
                .
              </Text>
            </View>

            <View>
              <Text style={[type.label, { marginBottom: 6 }]}>
                New Tire Type
              </Text>
              <View style={styles.rowGap}>
                {(['Original', 'Retreaded'] as TireType[]).map((tt) => {
                  const active = tireType === tt;
                  return (
                    <Pressable
                      key={tt}
                      onPress={() => handleTypeSelect(tt)}
                      style={[
                        styles.typeBtn,
                        {
                          backgroundColor: active
                            ? colors.accentSoft
                            : colors.surface,
                          borderColor: active ? colors.accent : colors.line,
                          borderWidth: active ? 2 : 1.2,
                        },
                      ]}
                    >
                      <View style={styles.typeHeader}>
                        <Text
                          style={[
                            type.subtitle,
                            {
                              fontSize: 13,
                              color: active ? colors.accentStrong : colors.ink,
                            },
                          ]}
                        >
                          {tt}
                        </Text>
                        <MaterialCommunityIcons
                          name={active ? 'check-circle' : 'circle-outline'}
                          size={16}
                          color={active ? colors.accent : colors.inkFaint}
                        />
                      </View>
                      <Text
                        style={[
                          type.caption,
                          {
                            color: active ? colors.accentStrong : colors.inkMuted,
                            marginTop: 2,
                          },
                        ]}
                      >
                        Target {formatKm(DEFAULT_TIRE_TARGET_KM[tt])}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View>
              <Text style={[type.label, { marginBottom: 6 }]}>
                Tire Brand &amp; Spec
              </Text>
              <TextInput
                value={brand}
                onChangeText={setBrand}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.line,
                    color: colors.ink,
                  },
                ]}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, marginTop: 10 }}
              >
                {BRAND_SUGGESTIONS.map((b) => {
                  const selected =
                    brand.trim().toLowerCase() === b.toLowerCase();
                  return (
                    <Pressable
                      key={b}
                      onPress={() => setBrand(b)}
                      style={[
                        styles.suggestChip,
                        {
                          backgroundColor: selected
                            ? colors.accent
                            : colors.surface,
                          borderColor: selected ? colors.accent : colors.line,
                          borderWidth: selected ? 1.5 : 1.2,
                        },
                      ]}
                    >
                      {selected && (
                        <MaterialCommunityIcons
                          name="check"
                          size={13}
                          color={colors.onAccent}
                        />
                      )}
                      <Text
                        style={{
                          fontFamily: selected ? fonts.bold : fonts.semibold,
                          fontSize: 12,
                          color: selected ? colors.onAccent : colors.ink,
                        }}
                      >
                        {b.split(' ').slice(0, 2).join(' ')}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            <View style={styles.rowGap}>
              <View style={styles.flex1}>
                <Text style={[type.label, { marginBottom: 6 }]}>
                  Fitted Odo (km)
                </Text>
                <TextInput
                  value={fittedOdo}
                  onChangeText={setFittedOdo}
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
                  Target km
                </Text>
                <TextInput
                  value={targetKm}
                  onChangeText={setTargetKm}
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
            </View>

            <View>
              <Text style={[type.label, { marginBottom: 6 }]}>
                Date (YYYY-MM-DD)
              </Text>
              <TextInput
                value={fittedDate}
                onChangeText={setFittedDate}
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
              onPress={handleConfirm}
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
                Confirm Replacement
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
  notice: {
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  typeBtn: {
    flex: 1,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1.2,
  },
  typeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: fonts.medium,
  },
  suggestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1.2,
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
