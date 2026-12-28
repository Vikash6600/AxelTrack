import React, { createContext, useCallback, useContext, useState } from 'react';
import type { TirePosition, Trip } from '../types/fleet';
import { getFocusedTireId, setFocusedTireId } from './tireFocusStore';
import { useFleetStore } from './useFleetStore';

interface ModalsContextValue {
  quickTripOpen: boolean;
  quickOilOpen: boolean;
  replaceState: { tires: TirePosition[]; pairMode: boolean } | null;
  vehicleModalMode: 'add' | 'edit' | null;
  tripDetail: Trip | null;
  openQuickTrip: () => void;
  closeQuickTrip: () => void;
  openQuickOil: () => void;
  closeQuickOil: () => void;
  openReplaceTire: (tires: TirePosition[], pairMode: boolean) => void;
  openReplaceMostWorn: () => void;
  closeReplaceTire: () => void;
  openVehicleModal: (mode: 'add' | 'edit') => void;
  closeVehicleModal: () => void;
  openTripDetail: (trip: Trip) => void;
  closeTripDetail: () => void;
}

const ModalsContext = createContext<ModalsContextValue | null>(null);

export const ModalsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { state, selectedVehicle } = useFleetStore();

  const [quickTripOpen, setQuickTripOpen] = useState(false);
  const [quickOilOpen, setQuickOilOpen] = useState(false);
  const [replaceState, setReplaceState] = useState<{
    tires: TirePosition[];
    pairMode: boolean;
  } | null>(null);
  const [vehicleModalMode, setVehicleModalMode] = useState<
    'add' | 'edit' | null
  >(null);
  const [tripDetailId, setTripDetailId] = useState<string | null>(null);
  const tripDetail = tripDetailId ? state.trips.find((trip) => trip.id === tripDetailId) ?? null : null;

  const openReplaceMostWorn = useCallback(() => {
    if (!selectedVehicle) return;
    const vehicleTires = state.tire_positions.filter(
      (t) => t.vehicle_id === selectedVehicle.id
    );
    if (vehicleTires.length === 0) return;

    const currentFocusId = getFocusedTireId();
    const anchor =
      vehicleTires.find((t) => t.id === currentFocusId) ??
      [...vehicleTires].sort((a, b) => {
        const pctA =
          Math.max(0, selectedVehicle.current_odometer - a.fitted_odo) /
          Math.max(1, a.target_km);
        const pctB =
          Math.max(0, selectedVehicle.current_odometer - b.fitted_odo) /
          Math.max(1, b.target_km);
        return pctB - pctA;
      })[0];

    if (!anchor) return;
    setFocusedTireId(anchor.id);

    const tires =
      anchor.sub_position !== 'single'
        ? vehicleTires.filter((t) => t.pair_id === anchor.pair_id)
        : [anchor];

    setReplaceState({ tires, pairMode: tires.length > 1 });
  }, [state.tire_positions, selectedVehicle]);

  return (
    <ModalsContext.Provider
      value={{
        quickTripOpen,
        quickOilOpen,
        replaceState,
        vehicleModalMode,
        tripDetail,
        openQuickTrip: () => selectedVehicle ? setQuickTripOpen(true) : setVehicleModalMode('add'),
        closeQuickTrip: () => setQuickTripOpen(false),
        openQuickOil: () => setQuickOilOpen(true),
        closeQuickOil: () => setQuickOilOpen(false),
        openReplaceTire: (tires, pairMode) =>
          setReplaceState({ tires, pairMode }),
        openReplaceMostWorn,
        closeReplaceTire: () => setReplaceState(null),
        openVehicleModal: (mode) => setVehicleModalMode(mode),
        closeVehicleModal: () => setVehicleModalMode(null),
        openTripDetail: (trip) => {
          setQuickTripOpen(false);
          setTripDetailId(trip.id);
        },
        closeTripDetail: () => setTripDetailId(null),
      }}
    >
      {children}
    </ModalsContext.Provider>
  );
};

export function useModals(): ModalsContextValue {
  const ctx = useContext(ModalsContext);
  if (!ctx) {
    throw new Error('useModals must be used inside ModalsProvider');
  }
  return ctx;
}
