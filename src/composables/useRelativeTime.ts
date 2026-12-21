import { onUnmounted, ref } from 'vue'

export function useRelativeTime() {
  const now = ref(Date.now())
  const relativeTime = new Intl.RelativeTimeFormat('de-DE', { numeric: 'always' })
  const clockId = setInterval(() => { now.value = Date.now() }, 1000)
  onUnmounted(() => clearInterval(clockId))

  function formatRelativeTime(timestamp: number | null | undefined): string {
    if (timestamp == null || !Number.isFinite(timestamp)) return 'Zeit unbekannt'

    const difference = now.value / 1000 - timestamp
    const seconds = Math.floor(Math.abs(difference))
    const direction = difference >= 0 ? -1 : 1

    if (seconds < 60) return relativeTime.format(direction * seconds, 'second')
    if (seconds < 3600) return relativeTime.format(direction * Math.floor(seconds / 60), 'minute')
    if (seconds < 86400) return relativeTime.format(direction * Math.floor(seconds / 3600), 'hour')
    return relativeTime.format(direction * Math.floor(seconds / 86400), 'day')
  }

  function formatDateTime(timestamp: string | undefined): string | undefined {
    if (!timestamp) return undefined
    const seconds = Date.parse(timestamp) / 1000
    return Number.isFinite(seconds) ? formatRelativeTime(seconds) : undefined
  }

  return { formatRelativeTime, formatDateTime }
}
