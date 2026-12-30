import React, { useId, useMemo, useRef, useState } from 'react';
import type { FleetState, Vehicle, Trip } from '../types/fleet';
import { correctTrip, calculateTrip, type TripResult, type TripReadings } from '../utils/tripRecords';
import { buildChassisGeometry, getWheelConfigMeta } from '../utils/axleLayouts';
import { computePairTelemetry, computeOilTelemetry } from '../utils/telemetry';
import { drawChassis, icons } from './art';

export type Action = 'menu' | 'theme' | 'retry' | 'tyre' | 'oil' | 'advancedTrip' | 'add' | 'select';
export type Command = (
  action: Action,
  vehicleId: string,
  tireId?: string,
  pair?: boolean,
) => Promise<void>;
export type Entry = TripReadings & {
  vehicle_id: string;
  driver_id: string;
  route: string;
  start_odo: number;
  completed_at: string;
};
export type Save = (input: Entry, id: string) => Promise<TripResult>;
export const fmt = (n: number) => n.toLocaleString('en-IN');
export const wheels = (v: Vehicle) => getWheelConfigMeta(v.wheel_config).badge;
export const tone = (name: string) => ({ '--tone': 'var(--' + name + ')' }) as React.CSSProperties;
export function Icon({ name }: { name: keyof typeof icons }) {
  return <span className="icon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icons[name] }} />;
}
export function Badge({ text, color }: { text: string; color: string }) {
  return (
    <span className="badge" style={tone(color)}>
      {text}
    </span>
  );
}
export function Bar({ value, color = 'blue' }: { value: number; color?: string }) {
  return (
    <div className="bar">
      <i style={{ width: Math.min(value, 100) + '%', background: 'var(--' + color + ')' }} />
    </div>
  );
}
export function Mini({ a, b, c, d }: { a: string; b: React.ReactNode; c: string; d: React.ReactNode }) {
  return (
    <div className="mini">
      <div className="box">
        <small>{a}</small>
        <strong>{b}</strong>
      </div>
      <div className="box">
        <small>{c}</small>
        <strong>{d}</strong>
      </div>
    </div>
  );
}
export function Reading({ label, value }: { label: string; value: string }) {
  return (
    <div className="split reading">
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}
export function slotName(axles: ReturnType<typeof buildChassisGeometry>['axles'], j: number) {
  const axle = axles[Math.floor(j / 2)];
  return (
    (axle.kind === 'lift' ? 'Lift' : (axle.isDual ? 'Rear ' : 'Steer ') + axle.axle_id.split('-')[1]) +
    ' · ' +
    (j % 2 ? 'Right' : 'Left')
  );
}
export function Manage({
  state,
  v,
  oil,
  setOil,
  single,
  setSingle,
  command,
  focus,
  setFocus,
}: {
  state: FleetState;
  v: Vehicle;
  oil: boolean;
  setOil: (v: boolean) => void;
  single: boolean;
  setSingle: (v: boolean) => void;
  command: Command;
  focus: string;
  setFocus: (id: string) => void;
}) {
  const uid = useId();
  const { axles } = useMemo(() => buildChassisGeometry(v.wheel_config), [v.wheel_config]);
  const steer = axles.filter((a) => !a.isDual).length;
  const tires = useMemo(
    () => state.tire_positions.filter((t) => t.vehicle_id === v.id),
    [state.tire_positions, v.id],
  );
  const initial = tires.find((t) => t.id === focus);
  const [slot, setSlot] = useState(
    initial
      ? Math.max(
          0,
          axles.findIndex((a) => a.axle_id === initial.axle_id),
        ) *
          2 +
          Number(initial.side === 'R')
      : steer * 2,
  );
  const [inner, setInner] = useState(initial?.sub_position === 'inner');
  const dual = axles[Math.floor(slot / 2)]?.isDual;
  const individual = dual && single;
  const positions = useMemo(
    () =>
      axles.flatMap((axle) =>
        ['L', 'R'].map((side) => {
          const fitted = tires.filter((t) => t.axle_id === axle.axle_id && t.side === side);
          const read = (part: string) =>
            computePairTelemetry(
              fitted.filter((t) => part === 'pair' || t.sub_position === part),
              v.current_odometer,
            );
          return {
            pair: read('pair'),
            single: read('single'),
            outer: read('outer'),
            inner: read('inner'),
          };
        }),
      ),
    [axles, tires, v.current_odometer],
  );
  const part = individual ? (inner ? 'inner' : 'outer') : dual ? 'pair' : 'single';
  const selected = positions[slot]?.[part];
  const worn = selected?.health !== 'healthy';
  const rig = useMemo(
    () =>
      drawChassis(
        axles.map((a) => (a.isDual ? 2 : 1)),
        steer,
        uid + '-',
      ),
    [axles, steer, uid],
  );
  const oils = state.oil_services.filter((o) => o.vehicle_id === v.id);
  const names = {
    engine_oil: 'Engine oil',
    crown_oil: 'Crown oil',
    gearbox_oil: 'Gearbox oil',
    wheel_grease: 'Wheel grease',
  };
  return (
    <>
      <div className="tray">
        <button aria-pressed={!oil} onClick={() => setOil(false)}>
          <Icon name="disc-3" />
          Tyres
        </button>
        <button aria-pressed={oil} onClick={() => setOil(true)}>
          <Icon name="droplet" />
          Oil &amp; grease
        </button>
      </div>
      {oil ? (
        <div className="box">
          {oils.map((o) => {
            const m = computeOilTelemetry(o, v.current_odometer),
              due = m.health !== 'healthy';
            return (
              <button key={o.id} className="oilReading" onClick={() => command('oil', v.id)}>
                <span className="split">
                  <b>{names[o.service_type]}</b>
                  <Badge text={due ? 'Due soon' : 'Healthy'} color={due ? 'hot' : 'green'} />
                </span>
                <Bar value={m.percentUsed} color={due ? 'hot' : 'green'} />
              </button>
            );
          })}
          {!oils.length && (
            <button className="empty" onClick={() => command('oil', v.id)}>
              Manage oil services
            </button>
          )}
        </div>
      ) : (
        <div className="box">
          <div className="tyreMode">
            <span>Tyre selection</span>
            <div className="tray tyreSwitch" role="group" aria-label="Tyre selection">
              <button aria-pressed={!single} onClick={() => setSingle(false)}>
                Pair
              </button>
              <button aria-pressed={single} onClick={() => setSingle(true)}>
                Single
              </button>
            </div>
          </div>
          <div className="inspect">
            <div className="axle" style={{ height: rig.px }}>
              <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: rig.art }} />
              {positions.map((readings, j) => {
                const axleIndex = Math.floor(j / 2);
                const dual = axles[axleIndex].isDual;
                const split = dual && single;
                const parts: (keyof typeof readings)[] = split
                  ? ['outer', 'inner']
                  : [dual ? 'pair' : 'single'];
                return parts.map((key) => {
                  const m = readings[key];
                  const side = j % 2 ? 'right' : 'left';
                  const label = !m ? 'not fitted' : m.health === 'healthy' ? 'healthy' : 'replace soon';
                  return (
                    <button
                      key={j + key}
                      className={side + (split ? ' individual ' + key : '')}
                      data-slot={j}
                      data-part={key}
                      aria-label={slotName(axles, j) + ' ' + key + ', ' + label}
                      aria-pressed={slot === j && part === key}
                      style={
                        {
                          top: rig.centers[axleIndex] - 22.5,
                          '--health': !m ? 'var(--dim)' : m.health === 'healthy' ? '#40d5ae' : '#ff904d',
                        } as React.CSSProperties
                      }
                      onClick={() => {
                        setSlot(j);
                        setInner(key === 'inner');
                        setFocus(m?.primary.id ?? '');
                      }}
                    >
                      <span className="tyre" />
                      {key === 'pair' && <span className="tyre" />}
                    </button>
                  );
                });
              })}
            </div>
            <div aria-live="polite">
              <small>{wheels(v)} chassis</small>
              <button
                title="Open tyre service"
                onClick={() => command('tyre', v.id, selected?.primary.id, !single)}
              >
                <h3 style={{ margin: '6px 0 4px' }}>{slotName(axles, slot)}</h3>
              </button>
              <small style={{ marginBottom: 7 }}>
                {individual
                  ? (inner ? 'Inner' : 'Outer') + ' tyre'
                  : dual
                    ? 'Pair · most worn'
                    : 'Single tyre'}
              </small>
              {selected ? (
                <>
                  <Badge text={worn ? 'Replace soon' : 'Healthy'} color={worn ? 'hot' : 'green'} />
                  <div style={{ marginTop: 12, fontWeight: 600 }}>{fmt(selected.kmRun)} km run</div>
                  <Bar value={selected.percentUsed} color={worn ? 'hot' : 'green'} />
                  <small>{fmt(selected.remainingKm)} km left</small>
                  <small style={{ marginTop: 8 }}>{selected.primary.tire_type}</small>
                </>
              ) : (
                <small>No tyre fitted</small>
              )}
              {individual && (
                <div className="positionChoice" role="group" aria-label="Tyre position">
                  {(slot % 2 ? ['Inner', 'Outer'] : ['Outer', 'Inner']).map((pos) => (
                    <button
                      key={pos}
                      aria-pressed={inner === (pos === 'Inner')}
                      onClick={() => {
                        setInner(pos === 'Inner');
                        setFocus(positions[slot][pos === 'Inner' ? 'inner' : 'outer']?.primary.id ?? '');
                      }}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function TripForm({
  demo,
  v,
  record,
  trips,
  driver,
  route,
  save,
  done,
  cancel,
  advanced,
  picker,
  summary,
}: {
  demo: boolean;
  v: Vehicle;
  record?: Trip;
  trips: Trip[];
  driver: string;
  route: string;
  save: Save;
  done: (trip: Trip) => void;
  cancel: () => void;
  advanced: () => void;
  picker: React.ReactNode;
  summary: React.ReactNode;
}) {
  const start = record?.start_odo ?? v.current_odometer;
  const [end, setEnd] = useState(String(record?.end_odo ?? (demo ? start + 2500 : '')));
  const [fuel, setFuel] = useState(String(record?.diesel_liters ?? (demo ? 625 : '')));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const preview = record
    ? correctTrip(trips, record.id, { end_odo: Number(end), diesel_liters: Number(fuel) })
    : calculateTrip({
        id: '',
        vehicle_id: v.id,
        driver_id: driver,
        route,
        start_odo: start,
        end_odo: Number(end),
        diesel_liters: Number(fuel),
        completed_at: '',
      });
  const valid = preview.ok;

  async function submit() {
    if (pending.current) return;
    if (!valid) {
      setError(preview.error);
      return;
    }
    if (!record && (!driver || !route)) {
      advanced();
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      const now = new Date();
      const result = await save(
        {
          vehicle_id: v.id,
          driver_id: driver,
          route,
          start_odo: start,
          end_odo: Number(end),
          diesel_liters: preview.trip.diesel_liters,
          completed_at: new Date(now.getTime() - now.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 10),
        },
        record?.id ?? '',
      );
      if (result.ok) done(result.trip);
      else setError(result.error);
    } catch {
      setError('Could not save this trip. Check the readings and try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <h2>{record ? 'Edit trip' : 'Log trip'}</h2>
      {!record && picker}
      {summary}
      <Reading label="Start odometer" value={fmt(start) + ' km'} />
      <label>
        Closing odometer (km)
        <input
          type="number"
          inputMode="numeric"
          value={end}
          onChange={(e) => {
            setEnd(e.target.value);
            setError('');
          }}
        />
      </label>
      <label>
        Diesel filled (L)
        <input
          type="number"
          inputMode="decimal"
          step="any"
          value={fuel}
          onChange={(e) => {
            setFuel(e.target.value);
            setError('');
          }}
        />
      </label>
      <div aria-live="polite">
        <Mini
          a="Distance"
          b={valid ? fmt(preview.trip.distance_km) + ' km' : '—'}
          c="Mileage"
          d={valid ? preview.trip.avg_mileage.toFixed(2) + ' km/L' : '—'}
        />
        {(error || (!valid && end && fuel)) && (
          <div role="alert">{error || (!valid && preview.error)}</div>
        )}
      </div>
      <button className="cta" disabled={busy} onClick={submit}>
        {record ? 'Save changes' : 'Complete trip'}
      </button>
      {record && (
        <button className="link cancel" onClick={cancel}>
          Cancel
        </button>
      )}
    </>
  );
}
