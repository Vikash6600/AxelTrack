import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import FleetDesign from '../../../mobile/src/v21/FleetDesign';
import { createSeedFleetState } from '../../data/seedFleet';
import { createSeedFleetState as mobileSeed } from '../../../mobile/src/data/seedFleet';

describe.each([
  ['web', createSeedFleetState],
  ['Expo', mobileSeed],
] as const)('V21 %s', (_, seed) => {
  const state = seed();
  const props = {
    state,
    selected: state.vehicles[0].id,
    scheme: 'light' as const,
    organization: 'Fleet',
    canEdit: true,
    demo: true,
    status: '',
    command: async () => {},
    save: async () => ({ ok: false as const, error: 'Unexpected save' }),
    sections: { heroMileage: true, quickActions: true, needsAction: true, fleetLorries: true },
  };

  it('applies device safe areas inside the full-screen surface only', () => {
    const insets = { top: 47, right: 0, bottom: 34, left: 0 };
    const app = renderToStaticMarkup(<FleetDesign {...props} insets={insets} />);
    expect(app).toContain('data-fullscreen="true"');
    expect(app).toContain('padding-top:47px');
    expect(app).toContain('padding-bottom:34px');
    const preview = renderToStaticMarkup(<FleetDesign {...props} />);
    expect(preview).not.toContain('data-fullscreen="true"');
  });

  it('opens Manage with the correct tyre controls for each chassis', () => {
    for (const vehicle of state.vehicles) {
      const html = renderToStaticMarkup(<FleetDesign {...props} selected={vehicle.id} />);
      expect(html).toContain('Manage lorry');
      const pairs = new Set(
        state.tire_positions.filter((t) => t.vehicle_id === vehicle.id).map((t) => t.axle_id + t.side),
      );
      expect(html.match(/data-slot="/g)?.length).toBe(pairs.size);
      expect(html).toContain('Pair · most worn');
    }
  });

  it('uses fleet readings and escapes organization names', () => {
    const home = renderToStaticMarkup(<FleetDesign {...props} initial="Home" organization="<demo>" />);
    expect(home).toContain('&lt;demo&gt;');
    expect(home).toContain('View all ' + state.trips.length + ' completed trips');
    expect(home).toContain('23 maintenance alerts');
    const alerts = renderToStaticMarkup(<FleetDesign {...props} initial="Alerts" />);
    expect(alerts).toContain('Maintenance alerts');
    expect(alerts).toContain('<strong>16</strong>');
    expect(alerts).toContain('<strong>7</strong>');
  });

  it('renders every trip and vehicle in the register and insights', () => {
    const register = renderToStaticMarkup(<FleetDesign {...props} initial="Trips" />);
    expect(register.match(/Trip #/g)).toHaveLength(state.trips.length);
    const insights = renderToStaticMarkup(<FleetDesign {...props} initial="Insights" />);
    expect(insights).toContain('Fuel efficiency');
    for (const v of state.vehicles) expect(insights).toContain(v.reg_number);
  });

  it('keeps example odometer and diesel inputs out of live fleets', () => {
    const form = renderToStaticMarkup(<FleetDesign {...props} initial="Log" demo={false} />);
    expect(form.match(/<input[^>]+value=""/g)).toHaveLength(2);
    const demo = renderToStaticMarkup(<FleetDesign {...props} initial="Log" />);
    expect(demo).toContain('4.00 km/L');
  });

  it('bounds the initial register and avoids creating trip rows in Manage for 10,000 trips', () => {
    const trips = Array.from({ length: 10000 }, (_, i) => ({
      ...state.trips[i % state.trips.length],
      id: 'load-' + i,
    }));
    const large = { ...state, trips };
    const register = renderToStaticMarkup(<FleetDesign {...props} state={large} initial="Trips" />);
    expect(register.match(/Trip #/g)).toHaveLength(40);
    expect(register).toContain('Trip #10000');
    expect(register).toContain('Show more trips');
    const manage = renderToStaticMarkup(<FleetDesign {...props} state={large} />);
    expect(manage).not.toContain('Trip #');
    expect(manage).toContain('Tyre selection');
  });

  it('does not crash when service records or tyres have not synced yet', () => {
    const missing = { ...state, tire_positions: [], oil_services: [], trips: [], drivers: [] };
    const html = renderToStaticMarkup(<FleetDesign {...props} state={missing} />);
    expect(html).toContain('No tyre fitted');
    expect(html).not.toContain('NaN');
    const log = renderToStaticMarkup(<FleetDesign {...props} state={missing} initial="Log" />);
    expect(log).toContain('Choose driver');
  });

  it('supports the 14-wheel lift layout including both lift positions', () => {
    const vehicle = { ...state.vehicles[0], wheel_config: '14_lift' as const };
    const html = renderToStaticMarkup(
      <FleetDesign {...props} state={{ ...state, vehicles: [vehicle] }} />,
    );
    expect(html).toContain('Lift · Left');
    expect(html).toContain('Lift · Right');
    expect(html.match(/data-slot="/g)).toHaveLength(10);
  });

  it('offers onboarding when no vehicle exists', () => {
    const html = renderToStaticMarkup(<FleetDesign {...props} state={{ ...state, vehicles: [] }} />);
    expect(html).toContain('Add lorry');
  });
});
