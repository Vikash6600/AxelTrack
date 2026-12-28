import { useSyncExternalStore } from 'react';
import { dispatchMutationRemote } from '../api/fleetApi';

export type HomeSectionId =
  | 'heroMileage'
  | 'quickActions'
  | 'fleetLorries'
  | 'needsAction'
  | 'lastHandover';

export type HomeSectionsMap = Record<HomeSectionId, boolean>;

export const HOME_SECTION_META: ReadonlyArray<{
  id: HomeSectionId;
  title: string;
  description: string;
}> = [
  {
    id: 'heroMileage',
    title: 'Trip overview',
    description: 'Total completed trips and fleet status filters',
  },
  {
    id: 'quickActions',
    title: 'Quick Actions Row',
    description: 'Log trip and inspect tyres',
  },
  {
    id: 'fleetLorries',
    title: 'Fleet Lorries List',
    description: 'Lorry readings and current status',
  },
  {
    id: 'needsAction',
    title: 'Needs Action Queue',
    description: 'Priority tyre, oil/grease & low-mileage alerts',
  },
  {
    id: 'lastHandover',
    title: 'Last Handover Strip',
    description: 'Most recent completed round trip & mileage summary',
  },
];

const DEFAULT_SECTIONS: HomeSectionsMap = {
  heroMileage: true,
  quickActions: true,
  fleetLorries: true,
  needsAction: true,
  lastHandover: true,
};

const STORAGE_KEY = 'axlepulse_web_home_sections_v1';

function loadInitial(): HomeSectionsMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SECTIONS };
    return { ...DEFAULT_SECTIONS, ...(JSON.parse(raw) as Partial<HomeSectionsMap>) };
  } catch {
    return { ...DEFAULT_SECTIONS };
  }
}

let state: HomeSectionsMap =
  typeof window !== 'undefined' ? loadInitial() : { ...DEFAULT_SECTIONS };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function setHomeSection(id: HomeSectionId, visible: boolean): void {
  state = { ...state, [id]: visible };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  void dispatchMutationRemote('UPDATE_PREFERENCES', { home_sections: state });
  emit();
}

export function toggleHomeSection(id: HomeSectionId): void {
  setHomeSection(id, !state[id]);
}

export function resetHomeSections(): void {
  state = { ...DEFAULT_SECTIONS };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  void dispatchMutationRemote('UPDATE_PREFERENCES', { home_sections: state });
  emit();
}

export function useHomeSections(): {
  sections: HomeSectionsMap;
  toggle: (id: HomeSectionId) => void;
  reset: () => void;
} {
  const sections = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state
  );
  return { sections, toggle: toggleHomeSection, reset: resetHomeSections };
}
