export function alarmStatusColor(status: string | undefined): string {
  if (status && /anfahrt/i.test(status)) return '#93c5fd'
  if (status && /\b5\s*min/i.test(status)) return '#4ade80'
  if (status && /\b10\s*min/i.test(status)) return '#facc15'
  return 'var(--text-secondary)'
}
