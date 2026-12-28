import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FleetState, Trip, Vehicle } from '../types/fleet';
import { computeVehicleFleetSummary, computeTireTelemetry } from '../utils/telemetry';
import { terrain } from './art';
import { design } from './style';
import {
  Badge,
  Bar,
  Icon,
  Manage,
  Mini,
  Reading,
  TripForm,
  fmt,
  wheels,
  tone,
  type Command,
  type Save,
} from './components';

type Page = 'Home' | 'Manage' | 'Trips' | 'Insights' | 'Log' | 'Alerts' | 'Fleet' | 'Preview' | 'Edit';
export type FleetDesignProps = {
  state: FleetState;
  selected: string;
  scheme: 'light' | 'dark';
  organization: string;
  canEdit: boolean;
  command: Command;
  save: Save;
  status: string;
  sections: { heroMileage: boolean; quickActions: boolean; needsAction: boolean; fleetLorries: boolean };
  initial?: Page;
  insets?: { top: number; right: number; bottom: number; left: number };
  demo: boolean;
};
const tabs = ['Home', 'Manage', 'Trips', 'Insights'] as const;
const symbols = ['house', 'sliders-horizontal', 'route', 'chart-no-axes-combined'] as const;
const activeTab: Record<Page, number> = {
  Home: 0,
  Manage: 1,
  Trips: 2,
  Insights: 3,
  Log: 2,
  Alerts: 1,
  Fleet: 0,
  Preview: 2,
  Edit: 2,
};
const statuses = [
  { value: 'On Trip', label: 'On trip', color: 'green' },
  { value: 'Idle / Handover', label: 'Idle', color: 'dim' },
  { value: 'Service Bay', label: 'In service', color: 'hot' },
] as const;
function byVehicle<T extends { vehicle_id: string }>(rows: T[]) {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const bucket = map.get(row.vehicle_id);
    if (bucket) bucket.push(row);
    else map.set(row.vehicle_id, [row]);
  }
  return map;
}
const mapArt = terrain(true);
const destination = (route: string) => route.split(/\s*(?:→|->)\s*/)[1] || route;
const sum = (trips: Trip[], field: 'distance_km' | 'diesel_liters') =>
  trips.reduce((n, t) => n + t[field], 0);

export default function FleetDesign({
  state,
  selected,
  scheme,
  organization,
  canEdit,
  command,
  save,
  status,
  sections,
  demo,
  insets,
  initial = 'Manage',
}: FleetDesignProps) {
  const [page, setPage] = useState<Page>(initial);
  const [oil, setOil] = useState(false);
  const [single, setSingle] = useState(false);
  const [filter, setFilter] = useState<Vehicle['status']>();
  const [focus, setFocus] = useState('');
  const [tripId, setTripId] = useState('');
  // Render a lorry immediately while Expo propagates its selection through the native bridge.
  const [selection, setSelection] = useState({ from: selected, id: selected });
  const vehicleId = selection.from === selected ? selection.id : selected;
  if (selection.from !== selected) setSelection({ from: selected, id: selected });
  const [limit, setLimit] = useState(40);
  const history = useRef<{ page: Page; vehicleId: string; oil: boolean; focus: string }[]>([]);
  const main = useRef<HTMLElement>(null);
  const active = activeTab[page];
  useLayoutEffect(() => {
    const el = main.current;
    if (!el) return;
    el.scrollTop = 0;
    const outer = el.closest('#apx-design');
    if (outer) outer.scrollTop = 0;
    // Keep Manage immediately interactive. Never duplicate the outgoing DOM.
    if (page === 'Manage' || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const animation = el.animate?.([{ opacity: 0.85 }, { opacity: 1 }], 115);
    return () => animation?.cancel();
  }, [page]);
  const trips = useMemo(
    () => [...state.trips].sort((a, b) => b.completed_at.localeCompare(a.completed_at)),
    [state.trips],
  );
  const vehicleNames = useMemo(
    () => new Map(state.vehicles.map((v) => [v.id, v.reg_number])),
    [state.vehicles],
  );
  const fleet = useMemo(() => {
    const logs = byVehicle(trips),
      positions = byVehicle(state.tire_positions),
      services = byVehicle(state.oil_services);
    const drivers = new Map(state.drivers.map((d) => [d.id, d]));
    return state.vehicles.map((v) => {
      const records = logs.get(v.id) ?? [];
      const tires = positions.get(v.id) ?? [];
      const oils = services.get(v.id) ?? [];
      const last = records[0];
      const driver = drivers.get(last?.driver_id);
      const route = v.active_route || last?.route || '';
      const summary = computeVehicleFleetSummary(v, tires, oils, records);
      return { v, route, driver, tires, ...summary };
    });
  }, [state, trips]);
  const recordIndex = tripId ? trips.findIndex((t) => t.id === tripId) : -1;
  const record = trips[recordIndex];
  const viewing = page === 'Preview' || page === 'Edit';
  const current = fleet.find((f) => f.v.id === (viewing ? record?.vehicle_id : vehicleId)) ?? fleet[0];
  const v = current?.v;
  const tyreCount = fleet.reduce((n, f) => n + f.tireAlerts, 0);
  const oilCount = fleet.reduce((n, f) => n + f.oilAlerts, 0);
  const alerts = tyreCount + oilCount;
  const { distance, diesel } = useMemo(
    () => ({ distance: sum(trips, 'distance_km'), diesel: sum(trips, 'diesel_liters') }),
    [trips],
  );
  const best = Math.max(...fleet.map((f) => f.avgMileage), 0);
  const urgent =
    page === 'Home'
      ? fleet
          .flatMap((f) =>
            f.tires.map((t) => ({ f, t, ...computeTireTelemetry(t, f.v.current_odometer) })),
          )
          .filter((t) => t.health !== 'healthy')
          .sort((a, b) => b.percentUsed - a.percentUsed)[0]
      : undefined;
  function go(next: Page, reset = false) {
    if (next === page) return;
    if (reset) history.current = [];
    else if (next !== page) history.current.push({ page, vehicleId, oil, focus });
    if (next === 'Trips' && reset) setLimit(40);
    setPage(next);
  }
  function back() {
    const last = history.current.pop();
    if (last) {
      setOil(last.oil);
      setFocus(last.focus);
      if (last.vehicleId) {
        setSelection({ from: selected, id: last.vehicleId });
        if (last.vehicleId !== selected) void command('select', last.vehicleId);
      }
    }
    setPage(last?.page ?? 'Home');
  }
  function select(id: string, tire = '') {
    setFocus(tire);
    setOil(false);
    setSelection({ from: selected, id });
    if (id !== selected) void command('select', id);
  }
  function manage(id: string, tire = '') {
    go('Manage');
    select(id, tire);
  }
  const picker = (page === 'Manage' || page === 'Log') && (
    <select
      aria-label="Selected lorry"
      className="select"
      value={v?.id ?? ''}
      onChange={(e) => select(e.target.value)}
    >
      {fleet.map(({ v }) => (
        <option value={v.id} key={v.id}>
          {v.reg_number} · {wheels(v)}
        </option>
      ))}
    </select>
  );
  const log = (
    <button className="cta" onClick={() => (v ? go('Log') : command('add', ''))}>
      <Icon name="plus" />
      Log trip
    </button>
  );
  const actions = (
    <div className="actions">
      {log}
      <button
        onClick={() => {
          setOil(false);
          go('Manage');
        }}
      >
        <Icon name="scan-line" />
        Inspect tyres
      </button>
    </div>
  );
  const list = (page === 'Home' || page === 'Fleet' || !v) && (
    <div className="box lineup">
      {fleet
        .filter((f) => page !== 'Fleet' || f.v.status === filter)
        .map(({ v, route, driver }) => {
          const info = statuses.find((s) => s.value === v.status) ?? statuses[1];
          const detail =
            v.status === 'On Trip'
              ? [destination(route), driver?.name].filter(Boolean).join(' · ')
              : v.status === 'Service Bay'
                ? 'Tyre service'
                : demo
                  ? 'Namakkal yard'
                  : 'Idle';
          return (
            <button
              key={v.id}
              className="item"
              data-selected={v.id === vehicleId}
              onClick={() => manage(v.id)}
            >
              <span className="plate">{wheels(v)}</span>
              <span className="grow">
                <b>{v.reg_number}</b>
                <small>{detail}</small>
              </span>
              <Badge text={v.status === 'Service Bay' ? 'In bay' : info.label} color={info.color} />
              <Icon name="chevron-right" />
            </button>
          );
        })}
      {!fleet.length && (
        <button className="item" onClick={() => command('add', '')}>
          Add lorry
        </button>
      )}
      {page === 'Fleet' && !fleet.some((f) => f.v.status === filter) && (
        <small className="empty">No matching lorries</small>
      )}
    </div>
  );
  const driver = viewing ? state.drivers.find((d) => d.id === record?.driver_id) : current?.driver;
  const route = viewing ? (record?.route ?? '') : (current?.route ?? '');
  const advanced = () => command('advancedTrip', v?.id ?? '');
  const summary = v && (
    <div
      className={'box tripInfo' + (viewing ? '' : ' clickable')}
      role={viewing ? undefined : 'button'}
      tabIndex={viewing ? undefined : 0}
      title={viewing ? undefined : 'Change route, driver or trip date'}
      onClick={viewing ? undefined : advanced}
      onKeyDown={(e) => {
        if (!viewing && e.key === 'Enter') void advanced();
      }}
    >
      <b>{route || 'Choose route'}</b>
      <small>
        {v.reg_number} · {wheels(v)}
      </small>
      <small>{driver?.name || 'Choose driver'}</small>
    </div>
  );
  const tripNumber = trips.length - recordIndex;
  const urgentLabel =
    urgent &&
    (urgent.t.axle_id.startsWith('rear')
      ? 'Rear'
      : urgent.t.axle_id.startsWith('lift')
        ? 'Lift'
        : 'Steer') +
      (urgent.t.side === 'L' ? ' left' : ' right') +
      (urgent.t.sub_position === 'single' ? '' : ' pair');
  const style = {
    ...(insets && {
      paddingTop: insets.top,
      paddingRight: insets.right,
      paddingBottom: insets.bottom,
      paddingLeft: insets.left,
    }),
    '--rad': '24px',
    '--blur': '22px',
    '--active': active,
    '--oil': Number(oil),
    '--single': Number(single),
  } as React.CSSProperties;
  return (
    <div id="apx-design" data-fullscreen={insets ? true : undefined} style={{ colorScheme: scheme }}>
      <style>{design}</style>
      <div className="apstage">
        <div
          className="ap"
          style={style}
          aria-label="AxlePulse"
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse') return;
            const el = (e.target as Element).closest<HTMLElement>('nav,.round,.reminder');
            if (el) el.style.setProperty('--px', e.clientX - el.getBoundingClientRect().left + 'px');
          }}
        >
          <div
            className="glassStage"
            data-away={page !== 'Home'}
            dangerouslySetInnerHTML={{ __html: mapArt }}
          />
          <header>
            <div className="lead">
              {page === 'Home' ? (
                <button className="logo" aria-label="Open side menu" onClick={() => command('menu', '')}>
                  <Icon name="mark" />
                </button>
              ) : (
                <button className="round" aria-label="Back" onClick={back}>
                  <Icon name="arrow-left" />
                </button>
              )}
            </div>
            <div
              className="grow clickable"
              role="button"
              tabIndex={0}
              onClick={() => command('menu', '')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void command('menu', '');
              }}
            >
              <div className="brand">
                Axle<span>Pulse</span>
              </div>
              <small>{organization}</small>
            </div>
            <button
              className="round"
              aria-label="Switch light or dark theme"
              onClick={(e) => {
                if (!window.matchMedia('(prefers-reduced-motion:reduce)').matches)
                  e.currentTarget.animate?.(
                    [{ transform: 'rotate(-85deg) scale(.78)' }, { transform: 'none' }],
                    { duration: 500, easing: 'cubic-bezier(.22,1,.32,1.06)' },
                  );
                void command('theme', '');
              }}
            >
              <Icon name="sun-moon" />
            </button>
            <button
              className="round"
              aria-label={alerts + ' maintenance alerts'}
              onClick={() => go('Alerts')}
            >
              <Icon name="bell" />
            </button>
          </header>
          <main ref={main}>
            {status && (
              <button className="link sync" onClick={() => command('retry', '')}>
                {status}
              </button>
            )}
            {page === 'Home' && (
              <>
                {sections.heroMileage && (
                  <div className="hero">
                    <div className="eyebrow">
                      <Icon name="route" />
                      Total trips
                    </div>
                    <button
                      className="total"
                      aria-label={'View all ' + trips.length + ' completed trips'}
                      onClick={() => go('Trips')}
                    >
                      <span className="num">{fmt(trips.length)}</span>
                      <span className="unit">completed</span>
                      <Icon name="arrow-up-right" />
                    </button>
                    <div className="summary">
                      {statuses.map((s) => (
                        <button
                          key={s.value}
                          style={tone(s.color)}
                          onClick={() => {
                            setFilter(s.value);
                            go('Fleet');
                          }}
                        >
                          <strong>{fleet.filter((f) => f.v.status === s.value).length}</strong>
                          <small>{s.label}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {sections.quickActions && actions}
                {sections.needsAction && (
                  <>
                    <div className="split gap">
                      <h3>Needs attention</h3>
                      <button className="link" onClick={() => go('Alerts')}>
                        {alerts} alerts <Icon name="arrow-up-right" />
                      </button>
                    </div>
                    {urgent ? (
                      <button className="reminder" onClick={() => manage(urgent.f.v.id, urgent.t.id)}>
                        <span className="tile">
                          <Icon name="disc-3" />
                        </span>
                        <span className="grow">
                          <b>
                            {urgentLabel} · {fmt(urgent.remainingKm)} km left
                          </b>
                          <small>
                            {urgent.f.v.reg_number} · {urgent.t.tire_type} tyres
                          </small>
                        </span>
                        <Icon name="chevron-right" />
                      </button>
                    ) : (
                      <button className="reminder" onClick={() => go('Alerts')}>
                        {oilCount ? oilCount + ' oil services due' : 'All clear'}
                      </button>
                    )}
                  </>
                )}
                {sections.fleetLorries && (
                  <>
                    <div className="fleetTitle">
                      <h3>My fleet</h3>
                      <small>
                        {fleet.length} {fleet.length === 1 ? 'lorry' : 'lorries'}
                      </small>
                    </div>
                    {list}
                  </>
                )}
              </>
            )}
            {page === 'Manage' && (
              <>
                <h2>Manage lorry</h2>
                {v ? (
                  <>
                    {picker}
                    <Manage
                      key={v.id + ':' + v.wheel_config}
                      {...{ state, v, oil, setOil, single, setSingle, command, focus, setFocus }}
                    />
                    <Mini a="Tyre alerts" b={current.tireAlerts} c="Oil alerts" d={current.oilAlerts} />
                    {log}
                  </>
                ) : (
                  list
                )}
              </>
            )}
            {page === 'Trips' && (
              <>
                <h2>Trip register</h2>
                <Mini a="Completed trips" b={trips.length} c="Distance" d={fmt(distance) + ' km'} />
                {log}
                <div className="fleetTitle">
                  <h3>Completed trips</h3>
                  <small>Latest first</small>
                </div>
                <div className="box routeList">
                  {trips.slice(0, limit).map((t, i) => (
                    <button
                      key={t.id}
                      className="item"
                      onClick={() => {
                        setTripId(t.id);
                        go('Preview');
                        select(t.vehicle_id);
                      }}
                    >
                      <span className="tile">
                        <Icon name="route" />
                      </span>
                      <span className="grow">
                        <b>{vehicleNames.get(t.vehicle_id) ?? 'Lorry'}</b>
                        <small>
                          {destination(t.route)} · Trip #{trips.length - i}
                        </small>
                      </span>
                      <Badge text={fmt(t.distance_km) + ' km'} color="blue" />
                    </button>
                  ))}
                  {trips.length > limit && (
                    <button className="link cancel" onClick={() => setLimit((n) => n + 40)}>
                      Show more trips
                    </button>
                  )}
                  {!trips.length && <small className="empty">No completed trips</small>}
                </div>
                {demo && <small className="session">Demo trips are saved on this device.</small>}
              </>
            )}
            {page === 'Insights' && (
              <>
                <h2>Fuel efficiency</h2>
                <Mini
                  a="Fleet mileage"
                  b={(diesel ? (distance / diesel).toFixed(2) : '—') + ' km/L'}
                  c="Diesel filled"
                  d={fmt(diesel) + ' L'}
                />
                <div className="box">
                  {fleet.map((f) => (
                    <button className="item" key={f.v.id} onClick={() => manage(f.v.id)}>
                      <span className="grow">
                        <span className="split">
                          <b>{f.v.reg_number}</b>
                          <strong>{f.avgMileage ? f.avgMileage.toFixed(2) : '—'} km/L</strong>
                        </span>
                        <Bar
                          value={f.avgMileage * 20}
                          color={best === f.avgMileage ? 'green' : 'blue'}
                        />
                        <small>{f.route.split('→').slice(0, 2).join('→')}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {page === 'Alerts' && (
              <>
                <h2>Maintenance alerts</h2>
                <Mini a="Tyres" b={tyreCount} c="Oil & grease" d={oilCount} />
                <div className="box">
                  {fleet.map((f) => (
                    <button
                      className="item"
                      key={f.v.id}
                      onClick={() => {
                        const due = f.tires
                          .map((t) => ({ t, ...computeTireTelemetry(t, f.v.current_odometer) }))
                          .filter((m) => m.health !== 'healthy')
                          .sort((a, b) => b.percentUsed - a.percentUsed)[0];
                        manage(f.v.id, due?.t.id);
                        if (!due && f.oilAlerts) setOil(true);
                      }}
                    >
                      <span className="tile alert">
                        <Icon name="wrench" />
                      </span>
                      <span className="grow">
                        <b>{f.v.reg_number}</b>
                        <small>
                          {f.tireAlerts} {f.tireAlerts === 1 ? 'tyre' : 'tyres'} · {f.oilAlerts} oil{' '}
                          {f.oilAlerts === 1 ? 'service' : 'services'}
                        </small>
                      </span>
                      <Badge text={f.totalAlerts + ' due'} color={f.totalAlerts ? 'hot' : 'green'} />
                    </button>
                  ))}
                </div>
              </>
            )}
            {page === 'Fleet' && (
              <>
                <h2>{statuses.find((s) => s.value === filter)?.label}</h2>
                {list}
                {actions}
                <button className="link" onClick={() => go('Home', true)}>
                  View full fleet
                </button>
              </>
            )}
            {page === 'Preview' && record && (
              <>
                <div className="split">
                  <h2>Trip preview</h2>
                  {canEdit && (
                    <button className="round" aria-label="Edit trip" onClick={() => go('Edit')}>
                      <Icon name="edit" />
                    </button>
                  )}
                </div>
                <div className="split">
                  <Badge text="Completed" color="green" />
                  <small>Trip #{tripNumber}</small>
                </div>
                {summary}
                <Mini
                  a="Distance"
                  b={fmt(record.distance_km) + ' km'}
                  c="Mileage"
                  d={record.avg_mileage.toFixed(2) + ' km/L'}
                />
                <div className="box">
                  <Reading label="Start odometer" value={fmt(record.start_odo) + ' km'} />
                  <Reading label="Closing odometer" value={fmt(record.end_odo) + ' km'} />
                  <Reading label="Diesel filled" value={fmt(record.diesel_liters) + ' L'} />
                </div>
                <button className="cta" onClick={() => go('Trips', true)}>
                  Done
                </button>
                {demo && <small className="session">Demo trips are saved on this device.</small>}
              </>
            )}
            {viewing && !record && <small className="empty">Trip unavailable</small>}
            {(page === 'Log' || (page === 'Edit' && record)) && v && (
              <TripForm
                key={v.id + page + (viewing ? tripId : v.current_odometer)}
                v={v}
                trips={trips}
                record={viewing ? record : undefined}
                demo={demo}
                driver={driver?.id ?? ''}
                {...{ route, save, advanced, picker, summary }}
                cancel={back}
                done={(t) => {
                  setTripId(t.id);
                  history.current = [{ page: 'Trips', vehicleId: t.vehicle_id, oil: false, focus: '' }];
                  setPage('Preview');
                }}
              />
            )}
          </main>
          <nav aria-label="Primary">
            {tabs.map((tab, i) => (
              <button
                key={tab}
                aria-current={active === i ? 'page' : undefined}
                onClick={() => go(tab, true)}
              >
                <Icon name={symbols[i]} />
                {tab}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
