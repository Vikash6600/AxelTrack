import { expect, it } from 'vitest';
import { registrationError } from '../../mobile/src/utils/vehicleRegistration';

const fleet = [{ id: 'a', reg_number: 'TN 28 AB 4521' }];

it('rejects duplicate registrations on create and edit', () => {
  expect(registrationError('TN 28 AB 4521', fleet)).toMatch(/already exists/);
  expect(registrationError(' tn-28ab4521 ', fleet, 'b')).toMatch(/already exists/);
});

it('allows the current lorry and distinct numbers', () => {
  expect(registrationError('TN28AB4521', fleet, 'a')).toBeNull();
  expect(registrationError('TN28AB4522', fleet)).toBeNull();
  expect(registrationError(' - ', fleet)).toMatch(/required/);
});
