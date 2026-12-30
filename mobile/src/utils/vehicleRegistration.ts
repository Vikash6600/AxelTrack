function registrationKey(value: string) {
  return value.toUpperCase().replace(/[\s-]+/g, '');
}

export function registrationError(
  value: string,
  fleet: readonly { id: string; reg_number: string }[],
  editingId?: string
) {
  const key = registrationKey(value);
  if (!key) return 'Registration number is required.';
  if (fleet.some((v) => v.id !== editingId && registrationKey(v.reg_number) === key)) {
    return 'A lorry with this registration already exists.';
  }
  return null;
}
