import { router } from 'expo-router';
import React, { createContext, useCallback, useContext, useState } from 'react';

export type ManagementSubTab = 'tyre' | 'oil';
export type MasterSectionTab = 'lorries' | 'routes' | 'drivers' | 'history';

interface ShellContextValue {
  homeRequest:number;
  requestHome:()=>void;
  pairMode: boolean;
  setPairMode: (pair: boolean) => void;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  managementSubTab: ManagementSubTab;
  setManagementSubTab: (tab: ManagementSubTab) => void;
  openManagement: (tab: ManagementSubTab) => void;
  masterSection: MasterSectionTab;
  setMasterSection: (tab: MasterSectionTab) => void;
  openMasterSection: (tab: MasterSectionTab) => void;
}

const ShellContext = createContext<ShellContextValue | null>(null);

export const ShellProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [homeRequest,setHomeRequest]=useState(0);
  const requestHome=useCallback(()=>setHomeRequest(count=>count+1),[]);
  const [pairMode, setPairMode] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [managementSubTab, setManagementSubTab] =
    useState<ManagementSubTab>('tyre');
  const [masterSection, setMasterSection] =
    useState<MasterSectionTab>('lorries');

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const openManagement = useCallback((tab: ManagementSubTab) => {
    setManagementSubTab(tab);
    setDrawerOpen(false);
    router.navigate('/chassis');
  }, []);

  const openMasterSection = useCallback((tab: MasterSectionTab) => {
    setMasterSection(tab);
    setDrawerOpen(false);
    router.navigate('/masters');
  }, []);

  return (
    <ShellContext.Provider
      value={{
        requestHome,
        homeRequest,
        pairMode,
        setPairMode,
        drawerOpen,
        openDrawer,
        closeDrawer,
        managementSubTab,
        setManagementSubTab,
        openManagement,
        masterSection,
        setMasterSection,
        openMasterSection,
      }}
    >
      {children}
    </ShellContext.Provider>
  );
};

export function useShell(): ShellContextValue {
  const ctx = useContext(ShellContext);
  if (!ctx) {
    throw new Error('useShell must be used inside ShellProvider');
  }
  return ctx;
}
