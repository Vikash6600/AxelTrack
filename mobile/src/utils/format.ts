export function formatIndianNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.round(value).toLocaleString('en-IN');
}

export function formatKm(value: number): string {
  return `${formatIndianNumber(value)} km`;
}

export function formatLiters(value: number): string {
  return `${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })} L`;
}

export function formatMileage(kmPerLiter: number): string {
  if (!Number.isFinite(kmPerLiter) || kmPerLiter <= 0) return '0.00 km/L';
  return `${kmPerLiter.toFixed(2)} km/L`;
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '0%';
  return `${Math.round(value)}%`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
