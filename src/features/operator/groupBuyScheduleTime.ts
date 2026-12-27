const koreaOffsetMs = 9 * 60 * 60 * 1000

export function koreaHourSlot(instant: string): { date: string; hour: string } {
  const milliseconds = new Date(instant).getTime()
  if (!Number.isFinite(milliseconds)) return { date: '', hour: '' }
  const local = new Date(milliseconds + koreaOffsetMs).toISOString()
  return { date: local.slice(0, 10), hour: local.slice(14, 23) === '00:00.000' ? local.slice(11, 13) : '' }
}

export function isoFromKoreaHour(date: string, hour: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3])$/.test(hour)) return null
  const value = new Date(`${date}T${hour}:00:00+09:00`)
  if (!Number.isFinite(value.getTime())) return null
  const slot = koreaHourSlot(value.toISOString())
  return slot.date === date && slot.hour === hour ? value.toISOString() : null
}
