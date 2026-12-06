export function earliestBookingDate(now = new Date()): string {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return [
    tomorrow.getFullYear(),
    String(tomorrow.getMonth() + 1).padStart(2, '0'),
    String(tomorrow.getDate()).padStart(2, '0'),
  ].join('-');
}

export function isFutureBookingDate(value: string | undefined, now = new Date()): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < earliestBookingDate(now)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
