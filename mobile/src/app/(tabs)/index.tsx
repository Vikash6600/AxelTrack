import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sync } from '../../api/fleetApi';
import { useAuth } from '../../store/useAuth';
import { useHomeSections } from '../../store/homeSectionsStore';
import { useFleetStore } from '../../store/useFleetStore';
import { setFocusedTireId } from '../../store/tireFocusStore';
import { useModals } from '../../store/useModals';
import { useShell } from '../../store/useShell';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import FleetDesign from '../../v21/NativeFleetDesign';

export default function Dashboard() {
  const insets = useSafeAreaInsets();
  const { state, selectedVehicle, selectVehicle, canEditTrips, logTrip, updateTrip, hydrated } =
    useFleetStore();
  const { scheme, colors, toggleScheme } = useAppTheme();
  const { membership, status: authStatus } = useAuth();
  const { openManagement, openDrawer, setPairMode, homeRequest } = useShell();
  const { openQuickTrip, openVehicleModal } = useModals();
  const { sections } = useHomeSections();
  const status = React.useSyncExternalStore(sync.subscribe, sync.status, sync.status);
  if (!hydrated) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, overflow: 'hidden' }}>
      <FleetDesign
        homeRequest={homeRequest}
        insets={insets}
        dom={{ style: { flex: 1 }, containerStyle: { flex: 1 }, matchContents: false }}
        selected={selectedVehicle?.id ?? ''}
        state={state}
        scheme={scheme}
        sections={sections}
        canEdit={canEditTrips}
        demo={authStatus === 'offlineDemo'}
        organization={
          membership?.orgName ||
          (authStatus === 'offlineDemo' ? 'Namakkal Bulk Logistics' : 'Fleet overview')
        }
        status={status || ''}
        save={async (input, id) =>
          id
            ? updateTrip(id, { end_odo: input.end_odo, diesel_liters: input.diesel_liters })
            : logTrip(input)
        }
        command={async (action, id, tireId, pair) => {
          if (id) selectVehicle(id);
          if (action === 'menu') openDrawer();
          if (action === 'theme') toggleScheme();
          if (action === 'retry') sync.retry();
          if (action === 'add') openVehicleModal('add');
          if (action === 'advancedTrip') openQuickTrip();
          if (action === 'oil' || action === 'tyre') {
            setPairMode(pair ?? true);
            setFocusedTireId(tireId ?? null);
            openManagement(action);
          }
        }}
      />
    </View>
  );
}
