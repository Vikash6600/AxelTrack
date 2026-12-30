import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createSeedFleetState } from '../../data/seedFleet';
import { TripDetailModal } from './TripDetailModal';

describe('completed trip preview', () => {
  const fleet = createSeedFleetState();
  const trip = fleet.trips[0];
  function render(editable: boolean) {
    return renderToStaticMarkup(
      <TripDetailModal
        trip={trip}
        routes={fleet.routes}
        vehicle={fleet.vehicles.find(v => v.id === trip.vehicle_id)}
        driver={fleet.drivers.find(d => d.id === trip.driver_id)}
        onClose={() => {}}
        onDone={() => {}}
        onUpdate={editable ? () => ({ ok: true, trip }) : undefined}
      />
    );
  }

  it('starts read-only and offers a labelled pencil for editors', () => {
    const html = render(true);
    expect(html).toContain('Trip preview');
    expect(html).toContain('aria-label="Edit trip"');
    expect(html).toContain('Done');
    expect(html).not.toContain('<input');
  });

  it('keeps the trip visible without edit controls for viewers', () => {
    const html = render(false);
    expect(html).toContain('Trip preview');
    expect(html).not.toContain('Edit trip');
    expect(html).not.toContain('<input');
  });
});
