import type { TirePosition, TireSide, TireSubPosition, WheelConfig } from '../types/fleet';

export type AxleKind = 'steer' | 'drive' | 'lift';

export interface AxleDescriptor {
  axle_id: string;
  label: string;
  shortLabel: string;
  kind: AxleKind;
  isDual: boolean;
  y: number;
}

export interface WheelConfigMeta {
  config: WheelConfig;
  label: string;
  badge: string;
  totalTires: number;
  summary: string;
}

export const WHEEL_CONFIG_OPTIONS: WheelConfigMeta[] = [
  {
    config: '10',
    label: '10-Wheeler',
    badge: '10W',
    totalTires: 10,
    summary: '1 Front Steer (2) + 2 Rear Dual (8)',
  },
  {
    config: '12',
    label: '12-Wheeler',
    badge: '12W',
    totalTires: 12,
    summary: '2 Front Steer (4) + 2 Rear Dual (8)',
  },
  {
    config: '14',
    label: '14-Wheeler',
    badge: '14W',
    totalTires: 14,
    summary: '1 Front Steer (2) + 3 Rear Dual (12)',
  },
  {
    config: '14_lift',
    label: '14-Wheeler (Lift)',
    badge: '14W-L',
    totalTires: 14,
    summary: '2 Front Steer (4) + 2 Rear Dual (8) + 1 Lift (2)',
  },
  {
    config: '16',
    label: '16-Wheeler',
    badge: '16W',
    totalTires: 16,
    summary: '2 Front Steer (4) + 3 Rear Dual (12)',
  },
];

export function getWheelConfigMeta(config: WheelConfig): WheelConfigMeta {
  return (
    WHEEL_CONFIG_OPTIONS.find((item) => item.config === config) ??
    WHEEL_CONFIG_OPTIONS[0]
  );
}

export interface ChassisGeometry {
  viewBoxWidth: number;
  viewBoxHeight: number;
  centerX: number;
  cabinTopY: number;
  cabinHeight: number;
  railStartY: number;
  railEndY: number;
  axles: AxleDescriptor[];
  driveshaftStartY: number;
  driveshaftEndY: number;
  fuelTankY: number;
  batteryBoxY: number;
}

/**
 * Generates deterministic vertical coordinates and axle metadata
 * for any supported Indian heavy commercial truck wheel configuration.
 */
export function buildChassisGeometry(config: WheelConfig): ChassisGeometry {
  const viewBoxWidth = 420;
  const centerX = 210;
  const cabinTopY = 38;
  const cabinHeight = 104;

  const axles: AxleDescriptor[] = [];

  const hasSecondSteer = config === '12' || config === '14_lift' || config === '16';
  const hasLiftAxle = config === '14_lift';
  const rearDualCount = config === '14' || config === '16' ? 3 : 2;

  // Front steer axle 1 aligns neatly under the cabin wheel arch
  axles.push({
    axle_id: 'steer-1',
    label: hasSecondSteer ? 'Front Steer Axle 1' : 'Front Steer Axle',
    shortLabel: 'F1',
    kind: 'steer',
    isDual: false,
    y: 112,
  });

  let cursorY = 188;

  if (hasSecondSteer) {
    axles.push({
      axle_id: 'steer-2',
      label: 'Front Steer Axle 2',
      shortLabel: 'F2',
      kind: 'steer',
      isDual: false,
      y: cursorY,
    });
    cursorY += 136;
  } else {
    cursorY += 120;
  }

  const fuelTankY = hasSecondSteer ? 226 : 172;
  const batteryBoxY = hasSecondSteer ? 228 : 174;

  if (hasLiftAxle) {
    axles.push({
      axle_id: 'lift-1',
      label: 'Pusher / Lift Axle',
      shortLabel: 'LIFT',
      kind: 'lift',
      isDual: false,
      y: cursorY,
    });
    cursorY += 88;
  }

  for (let i = 1; i <= rearDualCount; i++) {
    const suffix = i === 1 ? ' (Drive)' : i === 2 ? ' (Tandem)' : ' (Tag)';
    axles.push({
      axle_id: `rear-${i}`,
      label: `Rear Axle ${i}${suffix}`,
      shortLabel: `R${i}`,
      kind: 'drive',
      isDual: true,
      y: cursorY,
    });
    cursorY += 94;
  }

  const lastAxleY = axles[axles.length - 1].y;
  const railStartY = 82;
  const railEndY = lastAxleY + 62;
  const viewBoxHeight = railEndY + 52;

  const firstDriveAxle = axles.find((a) => a.kind === 'drive') ?? axles[axles.length - 1];
  const lastDriveAxle = [...axles].reverse().find((a) => a.kind === 'drive') ?? axles[axles.length - 1];

  return {
    viewBoxWidth,
    viewBoxHeight,
    centerX,
    cabinTopY,
    cabinHeight,
    railStartY,
    railEndY,
    axles,
    driveshaftStartY: 142,
    driveshaftEndY: Math.max(firstDriveAxle.y, lastDriveAxle.y),
    fuelTankY,
    batteryBoxY,
  };
}

export interface ExpectedTireSlot {
  id: string;
  axle_id: string;
  side: TireSide;
  sub_position: TireSubPosition;
  pair_id: string;
}

export function getExpectedTireSlots(
  vehicleId: string,
  config: WheelConfig
): ExpectedTireSlot[] {
  const geometry = buildChassisGeometry(config);
  const slots: ExpectedTireSlot[] = [];

  for (const axle of geometry.axles) {
    const sides: TireSide[] = ['L', 'R'];
    for (const side of sides) {
      const pair_id = `${vehicleId}__${axle.axle_id}__${side}`;
      if (!axle.isDual) {
        slots.push({
          id: `${pair_id}__single`,
          axle_id: axle.axle_id,
          side,
          sub_position: 'single',
          pair_id,
        });
      } else {
        slots.push({
          id: `${pair_id}__outer`,
          axle_id: axle.axle_id,
          side,
          sub_position: 'outer',
          pair_id,
        });
        slots.push({
          id: `${pair_id}__inner`,
          axle_id: axle.axle_id,
          side,
          sub_position: 'inner',
          pair_id,
        });
      }
    }
  }

  return slots;
}

export function formatTirePositionName(
  config: WheelConfig,
  tire: Pick<TirePosition, 'axle_id' | 'side' | 'sub_position'>,
  pairMode: boolean
): string {
  const geometry = buildChassisGeometry(config);
  const axle = geometry.axles.find((a) => a.axle_id === tire.axle_id);
  const axleName = axle ? axle.label : tire.axle_id;
  const sideLabel = tire.side === 'L' ? 'Left' : 'Right';

  if (tire.sub_position === 'single') {
    return `${axleName} · ${sideLabel}`;
  }

  if (pairMode) {
    return `${axleName} · ${sideLabel} Pair`;
  }

  const subLabel = tire.sub_position === 'outer' ? 'Outer' : 'Inner';
  return `${axleName} · ${sideLabel} ${subLabel}`;
}
