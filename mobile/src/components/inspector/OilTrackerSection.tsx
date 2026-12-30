import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { HealthStatus, OilService, Vehicle } from '../../types/fleet';
import { AnimatedBar, Card } from '../../ui/components/primitives';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import { formatKm, formatShortDate, todayIsoDate } from '../../utils/format';
import {
  computeOilTelemetry,
  getOilHealthLabel,
  OIL_SERVICE_META,
} from '../../utils/telemetry';

interface OilTrackerSectionProps {
  vehicle: Vehicle;
  oilServices: OilService[];
  onLogService: (payload: {
    serviceId: string;
    changed_odo: number;
    changed_date: string;
    brand_note?: string;
  }) => void;
  onUpdateInterval: (serviceId: string, intervalKm: number) => void;
}

export const OilTrackerSection: React.FC<OilTrackerSectionProps> = ({
  vehicle,
  oilServices,
  onLogService,
  onUpdateInterval,
}) => {
  const { colors, type } = useAppTheme();
  const [activeLogId, setActiveLogId] = useState<string | null>(null);
  const [logOdo, setLogOdo] = useState('');
  const [logNote, setLogNote] = useState('');
  const [editingIntervalId, setEditingIntervalId] = useState<string | null>(null);
  const [intervalInput, setIntervalInput] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const healthColor: Record<HealthStatus, { bar: string; bg: string }> = {
    healthy: { bar: colors.present, bg: colors.presentSoft },
    warning: { bar: colors.half, bg: colors.halfSoft },
    critical: { bar: colors.absent, bg: colors.absentSoft },
  };

  return (
    <View style={{ gap: space.md }}>
      <View>
        <Text style={type.title}>Oil &amp; Grease Intervals</Text>
        <Text style={type.caption}>
          Synced live to {formatKm(vehicle.current_odometer)}
        </Text>
      </View>

      <View style={{ gap: space.md }}>
        {oilServices.map((svc) => {
          const meta = OIL_SERVICE_META[svc.service_type];
          const tel = computeOilTelemetry(svc, vehicle.current_odometer);
          const hc = healthColor[tel.health];
          const isLogging = activeLogId === svc.id;
          const isHist = expandedId === svc.id;
          const isEdit = editingIntervalId === svc.id;

          return (
            <Card key={svc.id} style={{ gap: 10 }}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={[type.subtitle, { fontSize: 14 }]}>
                      {meta.label}
                    </Text>
                    <View style={[styles.badge, { backgroundColor: hc.bg }]}>
                      <Text
                        style={{
                          fontFamily: fonts.bold,
                          fontSize: 10,
                          color: hc.bar,
                        }}
                      >
                        {getOilHealthLabel(tel.health)}
                      </Text>
                    </View>
                  </View>
                  <Text style={type.caption}>{meta.subtitle}</Text>
                </View>

                <Pressable
                  onPress={() => {
                    if (isLogging) {
                      setActiveLogId(null);
                    } else {
                      setActiveLogId(svc.id);
                      setLogOdo(String(vehicle.current_odometer));
                      setLogNote('');
                    }
                  }}
                  style={[
                    styles.logBtn,
                    {
                      backgroundColor: colors.accentSoft,
                      borderColor: colors.line,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="wrench-outline"
                    size={13}
                    color={colors.accentStrong}
                  />
                  <Text
                    style={[
                      type.caption,
                      { color: colors.accentStrong, fontWeight: '700' },
                    ]}
                  >
                    Log
                  </Text>
                </Pressable>
              </View>

              <View style={styles.rowBetween}>
                <Text style={type.number}>{formatKm(tel.kmRun)} run</Text>
                <Text style={type.caption}>
                  {formatKm(tel.remainingKm)} left ({Math.round(tel.percentUsed)}%)
                </Text>
              </View>

              <AnimatedBar
                progress={tel.percentUsed / 100}
                color={hc.bar}
                height={8}
              />

              <View style={styles.rowBetween}>
                {isEdit ? (
                  <View style={styles.editRow}>
                    <TextInput
                      value={intervalInput}
                      onChangeText={setIntervalInput}
                      keyboardType="numeric"
                      style={[
                        styles.miniInput,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.accent,
                          color: colors.ink,
                        },
                      ]}
                    />
                    <Pressable
                      onPress={() => {
                        const val = Number(intervalInput);
                        if (Number.isFinite(val) && val >= 1000) {
                          onUpdateInterval(svc.id, val);
                        }
                        setEditingIntervalId(null);
                      }}
                      style={[styles.saveMini, { backgroundColor: colors.accent }]}
                    >
                      <MaterialCommunityIcons
                        name="check"
                        size={13}
                        color={colors.onAccent}
                      />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => {
                      setEditingIntervalId(svc.id);
                      setIntervalInput(String(svc.interval_km));
                    }}
                  >
                    <Text style={[type.caption, { color: colors.accent }]}>
                      Every {formatKm(svc.interval_km)} (edit)
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  onPress={() => setExpandedId(isHist ? null : svc.id)}
                >
                  <Text style={[type.caption, { color: colors.accent }]}>
                    History ({svc.history.length}) {isHist ? '▲' : '▼'}
                  </Text>
                </Pressable>
              </View>

              {isLogging && (
                <View
                  style={[
                    styles.inlineForm,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.accent,
                    },
                  ]}
                >
                  <TextInput
                    value={logOdo}
                    onChangeText={setLogOdo}
                    keyboardType="numeric"
                    placeholder="Odometer (km)"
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
                  <TextInput
                    value={logNote}
                    onChangeText={setLogNote}
                    placeholder="Oil grade / bay note (optional)"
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
                  <Pressable
                    onPress={() => {
                      const odo = Number(logOdo);
                      if (!Number.isFinite(odo) || odo < 0) return;
                      onLogService({
                        serviceId: svc.id,
                        changed_odo: odo,
                        changed_date: todayIsoDate(),
                        brand_note: logNote.trim() || undefined,
                      });
                      setActiveLogId(null);
                    }}
                    style={[styles.saveBtn, { backgroundColor: colors.accent }]}
                  >
                    <Text
                      style={{
                        fontFamily: fonts.bold,
                        fontSize: 12,
                        color: colors.onAccent,
                      }}
                    >
                      Save Service
                    </Text>
                  </Pressable>
                </View>
              )}

              {isHist && (
                <View style={{ gap: 4 }}>
                  {svc.history.map((rec) => (
                    <View
                      key={rec.id}
                      style={[
                        styles.histItem,
                        { backgroundColor: colors.surfaceMuted },
                      ]}
                    >
                      <Text style={[type.caption, { color: colors.ink, flex: 1, marginRight: 8 }]}>
                        {formatKm(rec.changed_odo)}
                        {rec.brand_note ? ` · ${rec.brand_note}` : ''}
                      </Text>
                      <Text style={[type.caption, { flexShrink: 0 }]}>
                        {formatShortDate(rec.changed_date)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniInput: {
    width: 84,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 11,
  },
  saveMini: {
    padding: 5,
    borderRadius: radius.sm,
  },
  inlineForm: {
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
  },
  saveBtn: {
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: radius.sm,
  },
  histItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
});
