import { latestTrip } from '../../../mobile/src/utils/fleetSync';
import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Bell, ChevronRight, Disc3, Droplets, Fuel, Plus, Route, ScanLine, SunMoon } from 'lucide-react';
import { sync } from '../../api/fleetApi';
import { useAppTheme } from '../../store/useTheme';
import { FleetMark, RouteArt } from './RouteArt';
import './home.css';
import { useHomeSections } from '../../store/homeSectionsStore';
import type {
  Driver,
  OilService,
  RouteMaster,
  TirePosition,
  Trip,
  Vehicle,
} from '../../types/fleet';
import {
  formatTirePositionName,
  getWheelConfigMeta,
} from '../../utils/axleLayouts';
import {
  formatKm,
  formatMileage,
} from '../../utils/format';
import {
  computeOilTelemetry,
  computeTireTelemetry,
  computeTripBenchmarkStatus,
  OIL_SERVICE_META,
  type VehicleFleetSummary,
} from '../../utils/telemetry';

interface HomeScreenProps {
  vehicles: Vehicle[];
  drivers: Driver[];
  summaries: VehicleFleetSummary[];
  tires: TirePosition[];
  oils: OilService[];
  trips: Trip[];
  routes: RouteMaster[];
  onOpenMenu: () => void;
  onSelectVehicle: (vehicleId: string) => void;
  onOpenManage: (sub: 'tyre' | 'oil', tire?: TirePosition) => void;
  onOpenTrips: () => void;
  onOpenLastTrip?: (trip: Trip) => void;
  onQuickTrip: () => void;
}

interface FleetActionItem {
  id: string;
  severity: 'danger' | 'warning';
  title: string;
  subtitle: string;
  badge: string;
  onClick: () => void;
}

const statuses = [
  { value: 'On Trip', label: 'On trip', tone: 'green' },
  { value: 'Idle / Handover', label: 'Idle', tone: 'dim' },
  { value: 'Service Bay', label: 'In service', tone: 'hot' },
] as const;

export const HomeScreen: React.FC<HomeScreenProps> = ({
  vehicles,
  drivers,
  summaries,
  tires,
  oils,
  trips,
  routes,
  onOpenMenu,
  onSelectVehicle,
  onOpenManage,
  onOpenTrips,
  onOpenLastTrip,
  onQuickTrip,
}) => {
  const { sections } = useHomeSections();
  const [showAllActions, setShowAllActions] = useState(false);

  const { scheme, toggleScheme } = useAppTheme();
  const status = React.useSyncExternalStore(sync.subscribe, sync.status, sync.status);
  const [filter, setFilter] = useState<Vehicle['status']>();
  const fleet = summaries.filter(s => !filter || s.vehicle.status === filter);

  const actionItems = useMemo<FleetActionItem[]>(() => {
    const items: FleetActionItem[] = [];
    const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));

    for (const tire of tires) {
      const veh = vehicleMap.get(tire.vehicle_id);
      if (!veh) continue;
      const tel = computeTireTelemetry(tire, veh.current_odometer);
      if (tel.health === 'healthy') continue;
      items.push({
        id: `act-tire-${tire.id}`,
        severity: tel.health === 'critical' ? 'danger' : 'warning',
        title: `${veh.reg_number} · ${formatTirePositionName(
          veh.wheel_config,
          tire,
          false
        )}`,
        subtitle: `${tire.tire_type} · ${formatKm(tel.kmRun)} run (${formatKm(
          tel.remainingKm
        )} left)`,
        badge: tel.health === 'critical' ? 'Change' : 'Soon',
        onClick: () => {
          onSelectVehicle(veh.id);
          onOpenManage('tyre', tire);
        },
      });
    }

    for (const oil of oils) {
      const veh = vehicleMap.get(oil.vehicle_id);
      if (!veh) continue;
      const tel = computeOilTelemetry(oil, veh.current_odometer);
      if (tel.health === 'healthy') continue;
      const meta = OIL_SERVICE_META[oil.service_type];
      items.push({
        id: `act-oil-${oil.id}`,
        severity: tel.health === 'critical' ? 'danger' : 'warning',
        title: `${veh.reg_number} · ${meta.label}`,
        subtitle: `${formatKm(tel.kmRun)} / ${formatKm(oil.interval_km)}`,
        badge: tel.health === 'critical' ? 'Overdue' : 'Due Soon',
        onClick: () => {
          onSelectVehicle(veh.id);
          onOpenManage('oil');
        },
      });
    }

    for (const trip of trips.slice(0, 8)) {
      const bench = computeTripBenchmarkStatus(trip, routes);
      if (bench.status !== 'low') continue;
      const veh = vehicleMap.get(trip.vehicle_id);
      if (!veh) continue;
      items.push({
        id: `act-trip-${trip.id}`,
        severity: 'warning',
        title: `${veh.reg_number} · Low Mileage (${formatMileage(
          trip.avg_mileage
        )})`,
        subtitle: `${trip.route} (${bench.label})`,
        badge: 'Fuel Check',
        onClick: () => {
          onSelectVehicle(veh.id);
          onOpenTrips();
        },
      });
    }

    return items.sort((a, b) =>
      a.severity === b.severity ? 0 : a.severity === 'danger' ? -1 : 1
    );
  }, [
    vehicles,
    tires,
    oils,
    trips,
    routes,
    onSelectVehicle,
    onOpenManage,
    onOpenTrips,
  ]);

  const shownActions = showAllActions ? actionItems : actionItems.slice(0, 1);
  const lastTrip = latestTrip(trips);
  const lastTripVeh = lastTrip
    ? vehicles.find((v) => v.id === lastTrip.vehicle_id)
    : undefined;
  const lastTripDriver = lastTrip
    ? drivers.find((d) => d.id === lastTrip.driver_id)
    : undefined;

  return (
    <div className="fleet-stage">
      <div className="fleet-home" style={{ colorScheme: scheme }}>
        <RouteArt />
        <header>
          <button className="logo" aria-label="Open side menu" onClick={onOpenMenu}><FleetMark /></button>
          <div className="grow">
            <div className="brand">Axle<span>Pulse</span></div>
            <small>Fleet overview</small>
          </div>
          <button className="round" onClick={toggleScheme} aria-label="Switch theme"><SunMoon /></button>
          <button className="round" aria-label={actionItems.length + ' alerts'} onClick={() => {
            setShowAllActions(true);
            requestAnimationFrame(() => document.getElementById('fleet-alerts')?.scrollIntoView({ block: 'start' }));
          }}><Bell /></button>
        </header>
        <div className="dashboard">
          {status && <button className="link" onClick={sync.retry}>{status}</button>}
          {sections.heroMileage && <div className="hero">
            <div className="eyebrow"><Route />Total trips</div>
            <button className="total" onClick={onOpenTrips}>
              <span className="num">{trips.length.toLocaleString('en-IN')}</span>
              <span className="unit">completed</span><ArrowUpRight />
            </button>
            <div className="summary">
              {statuses.map(({ value, label, tone }) => (
                <button key={value} style={{ '--tone': 'var(--' + tone + ')' } as React.CSSProperties} aria-pressed={filter === value}
                  onClick={() => setFilter(filter === value ? undefined : value)}>
                  <strong>{vehicles.filter(v => v.status === value).length}</strong>
                  <small>{label}</small>
                </button>
              ))}
            </div>
          </div>}
          {sections.quickActions && <div className="actions">
            <button onClick={onQuickTrip}><Plus />Log trip</button>
            <button onClick={() => onOpenManage('tyre')}><ScanLine />Inspect tyres</button>
          </div>}
          <div className="overview">
            {(sections.needsAction || showAllActions) && <section id="fleet-alerts">
              <div className="split gap"><h3>Needs attention</h3>
                <button className="link" onClick={() => setShowAllActions(!showAllActions)}>
                  {showAllActions ? 'Show less' : actionItems.length + ' alerts'} <ArrowUpRight />
                </button>
              </div>
              {!actionItems.length && <div className="box"><p className="empty">All clear</p></div>}
              {shownActions.map(item => (
                <button className="reminder" key={item.id} onClick={item.onClick}>
                  <span className="tile">{item.id.startsWith('act-tire') ? <Disc3 /> : item.id.startsWith('act-oil') ? <Droplets /> : <Fuel />}</span>
                  <span className="grow"><b>{item.title}</b><small>{item.subtitle}</small></span>
                  <ChevronRight />
                </button>
              ))}
            </section>}
            {(sections.fleetLorries || filter) && <section>
              <div className="fleetTitle"><h3>{filter ? statuses.find(s => s.value === filter)?.label : 'My fleet'}</h3>
                {filter ? <button className="link" onClick={() => setFilter(undefined)}>View all</button>
                  : <small>{fleet.length} {fleet.length === 1 ? 'lorry' : 'lorries'}</small>}
              </div>
              <div className="box lineup">
                {!fleet.length && <p className="empty">No lorries in this view</p>}
                {fleet.map(({ vehicle }) => {
                  const info = statuses.find(s => s.value === vehicle.status);
                  return <button className="item" key={vehicle.id} onClick={() => {
                    onSelectVehicle(vehicle.id);
                    onOpenManage('tyre');
                  }}>
                    <span className="plate">{getWheelConfigMeta(vehicle.wheel_config).badge}</span>
                    <span className="grow"><b>{vehicle.reg_number}</b><small>{formatKm(vehicle.current_odometer)}</small></span>
                    <span className="badge" style={{ '--tone': 'var(--' + info?.tone + ')' } as React.CSSProperties}>{info?.label}</span>
                    <ChevronRight />
                  </button>;
                })}
              </div>
            </section>}
          </div>
          {sections.lastHandover && lastTrip && <>
            <div className="fleetTitle"><h3>Last handover</h3></div>
            <div className="box"><button className="item" onClick={() => onOpenLastTrip ? onOpenLastTrip(lastTrip) : onOpenTrips()}>
              <Route /><span className="grow"><b>{lastTrip.route}</b><small>{lastTripVeh?.reg_number} · {lastTripDriver?.name}</small></span>
              {formatMileage(lastTrip.avg_mileage)}<ChevronRight />
            </button></div>
          </>}
        </div>
      </div>
    </div>
  );
};
