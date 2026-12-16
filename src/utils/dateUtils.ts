export function toMonthKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getCurrentMonthKey(): string {
  return toMonthKey(Date.now());
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = Number(mStr) || new Date().getMonth() + 1;
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = Number(mStr) || new Date().getMonth() + 1;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function formatShortMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = Number(mStr) || new Date().getMonth() + 1;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export function toDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateKeyLabel(
  dateKey: string,
  todayKey: string,
  yesterdayKey: string
): string {
  if (dateKey === todayKey) return 'Today';
  if (dateKey === yesterdayKey) return 'Yesterday';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatUpdatedTimestamp(ms: number): string {
  if (!ms) return 'No updates yet';
  const dt = new Date(ms);
  const datePart = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const timePart = dt.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  let rel = 'just now';
  if (diffSec >= 86400) rel = `${Math.floor(diffSec / 86400)}d ago`;
  else if (diffSec >= 3600) rel = `${Math.floor(diffSec / 3600)}h ago`;
  else if (diffSec >= 60) rel = `${Math.floor(diffSec / 60)}m ago`;
  return `${datePart}, ${timePart} (${rel})`;
}
