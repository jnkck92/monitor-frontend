import { computed, ref, toValue, watch } from 'vue'
import type { MaybeRefOrGetter, Ref } from 'vue'
import type { LocationQueryValue } from 'vue-router'

interface Announcement {
  id: string
  audio: Blob
}

interface PendingFinish {
  success: boolean
  sending: boolean
}

const REQUEST_TIMEOUT_MS = 10_000

type Client = LocationQueryValue | LocationQueryValue[] | undefined

interface AnnouncementErrors {
  pollError: Ref<string | null>
  playbackError: Ref<string | null>
  finishError: Ref<string | null>
}

function startAnnouncements(tenant: string, client: Client, errors: AnnouncementErrors): () => void {
  const { pollError, playbackError, finishError } = errors
  if (client === undefined) return () => {}
  if (typeof client !== 'string' || !client.trim()) {
    pollError.value = 'Ungültige Ansage-Kioskkennung in der URL'
    return () => {}
  }

  const headers = { 'X-Tenant': tenant, 'X-Announcement-Client': client }
  const queue: Announcement[] = []
  const activeIds = new Set<string>()
  const pendingFinishes = new Map<string, PendingFinish>()
  let stopped = false
  let playing = false
  let stopAudio: (() => void) | null = null

  async function sendFinish(id: string, pending: PendingFinish) {
    if (pending.sending) return
    pending.sending = true
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    try {
      const response = await fetch(`/api/v1/announcements/${encodeURIComponent(id)}/finish?success=${pending.success}`, {
        method: 'POST',
        headers,
        keepalive: true,
        signal: controller.signal,
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      pendingFinishes.delete(id)
      activeIds.delete(id)
      if (!stopped && pendingFinishes.size === 0) finishError.value = null
    } catch (error) {
      if (!stopped) finishError.value = `Ansage-Abschluss fehlgeschlagen: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}`
    } finally {
      clearTimeout(timeoutId)
      pending.sending = false
    }
  }

  function finish(id: string, success: boolean) {
    const pending = { success, sending: false }
    pendingFinishes.set(id, pending)
    void sendFinish(id, pending)
  }

  function play(audio: Blob): Promise<boolean> {
    return new Promise((resolve) => {
      let url: string
      let element: HTMLAudioElement
      try {
        url = URL.createObjectURL(audio)
        try {
          element = new Audio(url)
        } catch (error) {
          URL.revokeObjectURL(url)
          throw error
        }
      } catch (error) {
        playbackError.value = `Wiedergabe fehlgeschlagen: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}`
        resolve(false)
        return
      }

      let settled = false
      function complete(success: boolean, message?: string) {
        if (settled) return
        settled = true
        element.onended = null
        element.onerror = null
        element.pause()
        element.removeAttribute('src')
        URL.revokeObjectURL(url)
        stopAudio = null
        if (success) playbackError.value = null
        else if (!stopped) playbackError.value = message ?? 'Wiedergabe fehlgeschlagen'
        resolve(success)
      }

      stopAudio = () => complete(false)
      element.onended = () => complete(true)
      element.onerror = () => complete(false, 'Audiodatei konnte nicht abgespielt werden')
      try {
        void element.play().catch((error: unknown) => {
          complete(false, `Wiedergabe fehlgeschlagen: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}`)
        })
      } catch (error) {
        complete(false, `Wiedergabe fehlgeschlagen: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}`)
      }
    })
  }

  async function playQueue() {
    if (playing) return
    playing = true
    while (!stopped && queue.length) {
      const announcement = queue.shift()
      if (!announcement) break
      const success = await play(announcement.audio)
      finish(announcement.id, success)
    }
    playing = false
  }

  async function poll() {
    if (stopped) return
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    try {
      const response = await fetch('/api/v1/announcements/next', { method: 'POST', headers, signal: controller.signal })
      if (response.status === 204) {
        if (!stopped) pollError.value = null
        return
      }
      if (response.status === 403) throw new Error('Client-ID stimmt nicht mit der Backend-Konfiguration überein (HTTP 403)')
      if (response.status === 404) throw new Error('Mandant unbekannt oder Ansagen deaktiviert (HTTP 404)')
      if (response.status !== 200) throw new Error(`HTTP ${response.status}`)

      const id = response.headers.get('X-Announcement-Id')
      if (!id) throw new Error('Ansage ohne X-Announcement-Id empfangen')
      if (activeIds.has(id)) throw new Error(`Ansage ${id} wurde erneut zugewiesen`)
      activeIds.add(id)

      try {
        const contentType = response.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase()
        if (contentType !== 'audio/wav') throw new Error('Antwort ist keine WAV-Audiodatei')
        const audio = await response.blob()
        if (!audio.size) throw new Error('Audiodatei ist leer')
        if (stopped) {
          finish(id, false)
        } else {
          queue.push({ id, audio })
          void playQueue()
        }
        if (!stopped) pollError.value = null
      } catch (error) {
        finish(id, false)
        if (!stopped) {
          pollError.value = null
          playbackError.value = `Ansage konnte nicht geladen werden: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}`
        }
      }
    } catch (error) {
      if (!stopped) pollError.value = `Ansage-Abfrage fehlgeschlagen: ${error instanceof Error ? error.message : 'Unbekannter Fehler'}`
    } finally {
      clearTimeout(timeoutId)
    }
  }

  function tick() {
    void poll()
    for (const [id, pending] of pendingFinishes) void sendFinish(id, pending)
  }

  tick()
  const intervalId = setInterval(tick, 1000)
  return () => {
    stopped = true
    clearInterval(intervalId)
    stopAudio?.()
    for (const announcement of queue.splice(0)) finish(announcement.id, false)
  }
}

export function useAnnouncements(tenant: MaybeRefOrGetter<string>, client: MaybeRefOrGetter<Client>) {
  const errors: AnnouncementErrors = {
    pollError: ref(null),
    playbackError: ref(null),
    finishError: ref(null),
  }
  const announcementError = computed(() =>
    [errors.pollError.value, errors.playbackError.value, errors.finishError.value].filter(Boolean).join(' · ') || null,
  )
  const announcementConfigured = computed(() => {
    const value = toValue(client)
    return typeof value === 'string' && value.trim().length > 0
  })

  watch(
    () => [toValue(tenant), toValue(client)] as const,
    ([currentTenant, currentClient], _previous, onCleanup) => {
      errors.pollError.value = null
      errors.playbackError.value = null
      errors.finishError.value = null
      onCleanup(startAnnouncements(currentTenant, currentClient, errors))
    },
    { immediate: true },
  )

  return { announcementError, announcementConfigured }
}
