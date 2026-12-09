import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LorryChassisBay } from '../../components/chassis/LorryChassisBay';
import { OilTrackerSection } from '../../components/inspector/OilTrackerSection';
import { TireInspectorCard } from '../../components/inspector/TireInspectorCard';
import { ScrollHeader } from '../../components/shell/ScrollHeader';
import { useFleetStore } from '../../store/useFleetStore';
import { useModals } from '../../store/useModals';
import { useShell } from '../../store/useShell';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';
import { getWheelConfigMeta } from '../../utils/axleLayouts';
import { formatKm } from '../../utils/format';

export default function ManagementScreen() {
  const insets = useSafeAreaInsets();
  const { colors, type } = useAppTheme();
  const {
    state,
    selectedVehicle,
    selectVehicle,
    focusedTireId,
    setFocusedTireId,
    updateTireTarget,
    logOilService,
    updateOilInterval,
  } = useFleetStore();
  const { openReplaceTire, openVehicleModal } = useModals();
  const { managementSubTab, setManagementSubTab } = useShell();

  const [pairMode, setPairMode] = useState(true);
  const wheelMeta = getWheelConfigMeta(selectedVehicle.wheel_config);

  const vehicleTires = useMemo(
    () => state.tire_positions.filter((t) => t.vehicle_id === selectedVehicle.id),
    [state.tire_positions, selectedVehicle.id]
  );

  const vehicleHistory = useMemo(
    () => state.tire_history.filter((h) => h.vehicle_id === selectedVehicle.id),
    [state.tire_history, selectedVehicle.id]
  );

  const vehicleOils = useMemo(
    () => state.oil_services.filter((o) => o.vehicle_id === selectedVehicle.id),
    [state.oil_services, selectedVehicle.id]
  );

  const selectedTires = useMemo(() => {
    if (!focusedTireId) return [];
    const anchor = vehicleTires.find((t) => t.id === focusedTireId);
    if (!anchor) return [];
    if (pairMode && anchor.sub_position !== 'single') {
      return vehicleTires.filter((t) => t.pair_id === anchor.pair_id);
    }
    return [anchor];
  }, [focusedTireId, vehicleTires, pairMode]);

  const selectedTireIds = useMemo(
    () => new Set(selectedTires.map((t) => t.id)),
    [selectedTires]
  );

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
        caption={formatKm(selectedVehicle.current_odometer)}
        label={`${selectedVehicle.reg_number} · ${wheelMeta.badge}`}
      />

      <View style={styles.titleRow}>
        <Text style={type.display}>Management</Text>
        <Pressable
          onPress={() => openVehicleModal('edit')}
          style={[
            styles.configPill,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <Text
            style={{
              fontFamily: fonts.bold,
              fontSize: 11,
              color: colors.accentStrong,
            }}
          >
            {selectedVehicle.reg_number} · {wheelMeta.badge}
          </Text>
          <MaterialCommunityIcons
            name="tune-variant"
            size={13}
            color={colors.accentStrong}
          />
        </Pressable>
      </View>

      {/* Lorry Quick Switcher Strip */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {state.vehicles.map((v) => {
          const active = v.id === selectedVehicle.id;
          const m = getWheelConfigMeta(v.wheel_config);
          return (
            <Pressable
              key={v.id}
              onPress={() => selectVehicle(v.id)}
              style={[
                styles.lorryChip,
                {
                  backgroundColor: active ? colors.accentSoft : colors.surface,
                  borderColor: active ? colors.accent : colors.line,
                },
              ]}
            >
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 11,
                  color: active ? colors.accentStrong : colors.ink,
                }}
              >
                {v.reg_number} · {m.badge}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Separate Options: Tyre Management vs Oil & Grease */}
      <View
        style={[
          styles.segBar,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}
      >
        {(
          [
            { id: 'tyre', label: 'Tyre Management', icon: 'tire' as const },
            { id: 'oil', label: 'Oil & Grease', icon: 'oil' as const },
          ] as const
        ).map((tab) => {
          const active = managementSubTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setManagementSubTab(tab.id)}
              style={[
                styles.segItem,
                active && { backgroundColor: colors.accent },
              ]}
            >
              <MaterialCommunityIcons
                name={tab.icon}
                size={15}
                color={active ? colors.onAccent : colors.inkMuted}
              />
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 12,
                  color: active ? colors.onAccent : colors.inkMuted,
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {managementSubTab === 'tyre' ? (
        <View style={{ gap: space.lg }}>
          <LorryChassisBay
            vehicle={selectedVehicle}
            tires={vehicleTires}
            selectedTireIds={selectedTireIds}
            pairMode={pairMode}
            onTogglePairMode={setPairMode}
            onSelectTire={(tire) => setFocusedTireId(tire.id)}
            onClearSelection={() => setFocusedTireId(null)}
          />

          <TireInspectorCard
            vehicle={selectedVehicle}
            allVehicleTires={vehicleTires}
            selectedTires={selectedTires}
            tireHistory={vehicleHistory}
            pairMode={pairMode}
            onSwitchToSingleMode={() => setPairMode(false)}
            onSelectTireFromWatchlist={(tire) => setFocusedTireId(tire.id)}
            onOpenReplace={() => {
              if (selectedTires.length > 0) {
                openReplaceTire(selectedTires, pairMode);
              }
            }}
            onUpdateTargetKm={updateTireTarget}
          />
        </View>
      ) : (
        <OilTrackerSection
          vehicle={selectedVehicle}
          oilServices={vehicleOils}
          onLogService={logOilService}
          onUpdateInterval={updateOilInterval}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  configPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  lorryChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  segBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 18,
    borderWidth: 1,
    gap: 4,
  },
  segItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
  },
});
