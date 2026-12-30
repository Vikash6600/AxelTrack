-- AxlePulse Fleet Telemetry — 0004 Canonical Namakkal Long-Haul Seed
-- Safe to re-run (uses ON CONFLICT DO NOTHING).

do $$
declare
  v_org_id uuid := '11111111-1111-4111-8111-111111111111'::uuid;
begin
  insert into public.organizations (id, name, city)
  values (v_org_id, 'Namakkal Bulk Logistics', 'Namakkal')
  on conflict (id) do nothing;

  -- Routes
  insert into public.routes (id, org_id, name, approx_distance_km, target_mileage_kml) values
    ('rte-delhi',    v_org_id, 'Namakkal → Delhi → Madurai → Namakkal',     5150, 4.00),
    ('rte-kolkata',  v_org_id, 'Namakkal → Kolkata → Vijayawada → Namakkal', 3950, 3.90),
    ('rte-mumbai',   v_org_id, 'Namakkal → Mumbai → Coimbatore → Namakkal',  2750, 4.25),
    ('rte-guwahati', v_org_id, 'Namakkal → Guwahati → Chennai → Namakkal',   6400, 3.55)
  on conflict (id) do nothing;

  -- Drivers
  insert into public.drivers (id, org_id, name, phone) values
    ('drv-senthil', v_org_id, 'M. Senthil Kumar', '+91 98422 41890'),
    ('drv-murugan', v_org_id, 'K. Muruganandam',  '+91 94430 77214'),
    ('drv-velu',    v_org_id, 'R. Velusamy',      '+91 97870 19283'),
    ('drv-karthik', v_org_id, 'S. Karthikeyan',   '+91 99421 63540')
  on conflict (id) do nothing;

  -- Vehicles (12W, 14W, 10W, 16W)
  insert into public.vehicles (id, org_id, reg_number, model_name, wheel_config, current_odometer, active_route, status) values
    ('veh-tn28-4521', v_org_id, 'TN 28 AB 4521', 'Ashok Leyland 3520 Twin-Steer', '12', 248600, 'Namakkal → Delhi → Madurai → Namakkal', 'On Trip'),
    ('veh-tn88-9014', v_org_id, 'TN 88 C 9014',  'BharatBenz 4228R',              '14', 312450, 'Namakkal → Kolkata → Vijayawada → Namakkal', 'Service Bay'),
    ('veh-tn28-7742', v_org_id, 'TN 28 D 7742',  'Tata Signa 2823.K',             '10', 184200, 'Namakkal → Mumbai → Coimbatore → Namakkal', 'At Yard'),
    ('veh-tn34-5508', v_org_id, 'TN 34 F 5508',  'Ashok Leyland 4825',            '16', 406900, 'Namakkal → Guwahati → Chennai → Namakkal', 'On Trip')
  on conflict (id) do nothing;

  -- Provision tire slots via RPC helper for clean alignment
  perform public.fn_provision_vehicle_slots(v_org_id, 'veh-tn28-4521', '12', 248600);
  perform public.fn_provision_vehicle_slots(v_org_id, 'veh-tn88-9014', '14', 312450);
  perform public.fn_provision_vehicle_slots(v_org_id, 'veh-tn28-7742', '10', 184200);
  perform public.fn_provision_vehicle_slots(v_org_id, 'veh-tn34-5508', '16', 406900);

  -- Handover Trips
  insert into public.trips (id, org_id, vehicle_id, driver_id, route_id, route, start_odo, end_odo, diesel_liters, completed_at, notes) values
    ('trip-101', v_org_id, 'veh-tn28-4521', 'drv-senthil', 'rte-delhi',    'Namakkal → Delhi → Madurai → Namakkal',      243420, 248600, 1280, '2026-12-06', 'Returned via Nagpur; full tank refill at Namakkal IOCL bunk.'),
    ('trip-102', v_org_id, 'veh-tn28-4521', 'drv-murugan', 'rte-kolkata',  'Namakkal → Kolkata → Vijayawada → Namakkal', 239480, 243420, 1010, '2026-11-21', 'Clean handover at Namakkal yard; full tank topped at Sankari.'),
    ('trip-103', v_org_id, 'veh-tn28-4521', 'drv-senthil', 'rte-mumbai',   'Namakkal → Mumbai → Coimbatore → Namakkal',  236640, 239480,  670, '2026-11-08', 'Smooth highway run; above target mileage.'),
    ('trip-104', v_org_id, 'veh-tn88-9014', 'drv-karthik', 'rte-kolkata',  'Namakkal → Kolkata → Vijayawada → Namakkal', 307610, 312450, 1270, '2026-12-03', 'Coastal highway diversion near Visakhapatnam.'),
    ('trip-105', v_org_id, 'veh-tn28-7742', 'drv-velu',    'rte-mumbai',   'Namakkal → Mumbai → Coimbatore → Namakkal',  181460, 184200,  635, '2026-12-01', 'Full tank top-up verified before yard parking.'),
    ('trip-106', v_org_id, 'veh-tn34-5508', 'drv-karthik', 'rte-guwahati', 'Namakkal → Guwahati → Chennai → Namakkal',   400500, 406900, 1840, '2026-11-29', 'Heavy ghat stretch in Assam; 16-wheeler full load.'),
    ('trip-107', v_org_id, 'veh-tn28-7742', 'drv-velu',    'rte-mumbai',   'Namakkal → Hyderabad → Salem → Namakkal',    179660, 181460,  408, '2026-11-16', null),
    ('trip-108', v_org_id, 'veh-tn88-9014', 'drv-murugan', 'rte-delhi',    'Namakkal → Delhi → Madurai → Namakkal',      303690, 307610,  985, '2026-11-14', null)
  on conflict (id) do nothing;

  -- Oil Services
  insert into public.oil_services (id, org_id, vehicle_id, service_type, interval_km, last_changed_odo, last_changed_date) values
    ('veh-tn28-4521__engine_oil',   v_org_id, 'veh-tn28-4521', 'engine_oil',   80000,  171200, '2026-08-19'),
    ('veh-tn28-4521__crown_oil',    v_org_id, 'veh-tn28-4521', 'crown_oil',    100000, 174000, '2026-08-29'),
    ('veh-tn28-4521__gearbox_oil',  v_org_id, 'veh-tn28-4521', 'gearbox_oil',  100000, 198600, '2026-09-25'),
    ('veh-tn28-4521__wheel_grease', v_org_id, 'veh-tn28-4521', 'wheel_grease', 50000,  209800, '2026-10-18')
  on conflict (id) do nothing;
end $$;
