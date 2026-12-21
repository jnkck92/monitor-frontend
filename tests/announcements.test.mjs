import assert from 'node:assert/strict'
import test from 'node:test'
import { createRenderer, h, ref } from 'vue'
import { useAnnouncements } from '../src/composables/useAnnouncements.ts'

const renderer = createRenderer({
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText() {},
  setElementText() {},
  insert() {},
  remove() {},
  parentNode: () => null,
  nextSibling: () => null,
})

const flush = async () => {
  for (let i = 0; i < 3; i++) await new Promise(setImmediate)
}

function wav(id) {
  return new Response(new Blob(['audio'], { type: 'audio/wav' }), {
    status: 200,
    headers: { 'X-Announcement-Id': id, 'Content-Type': 'audio/wav' },
  })
}

function setup(t, client, options = {}) {
  const calls = []
  const audios = []
  const ticks = []
  const next = [...(options.next ?? [])]
  const finishes = [...(options.finishes ?? [])]
  const previousAudio = Object.getOwnPropertyDescriptor(globalThis, 'Audio')

  globalThis.Audio = class {
    constructor() {
      audios.push(this)
    }

    play() {
      return options.rejectPlayback ? Promise.reject(new Error('Autoplay blockiert')) : Promise.resolve()
    }

    pause() {}
    removeAttribute() {}
  }
  t.after(() => {
    if (previousAudio) Object.defineProperty(globalThis, 'Audio', previousAudio)
    else delete globalThis.Audio
  })
  t.mock.method(globalThis, 'setInterval', (callback) => {
    ticks.push(callback)
    return ticks.length
  })
  t.mock.method(globalThis, 'clearInterval', () => {})
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, init })
    if (url.endsWith('/next')) {
      const response = next.shift()
      return typeof response === 'function' ? response() : response ?? new Response(null, { status: 204 })
    }
    return finishes.shift() ?? new Response(null, { status: 200 })
  })

  let state
  const app = renderer.createApp({
    setup() {
      state = useAnnouncements('tenant-a', client)
      return () => h('div')
    },
  })
  app.mount({})
  return { app, state, calls, audios, ticks }
}

test('only configured kiosks poll for announcements', async (t) => {
  const { app, state, calls, ticks } = setup(t, undefined)
  await flush()
  assert.equal(state.announcementError.value, null)
  assert.equal(calls.length, 0)
  assert.equal(ticks.length, 0)
  app.unmount()
})

test('starts and stops polling when the kiosk URL selection changes', async (t) => {
  const client = ref(undefined)
  const { app, state, calls, ticks } = setup(t, client)
  await flush()
  assert.equal(calls.length, 0)
  assert.equal(state.announcementConfigured.value, false)

  client.value = 'alarm-kiosk'
  await flush()
  assert.equal(calls.length, 1)
  assert.equal(calls[0].init.headers['X-Announcement-Client'], 'alarm-kiosk')
  assert.equal(state.announcementConfigured.value, true)

  client.value = undefined
  await flush()
  ticks[0]()
  await flush()
  assert.equal(calls.length, 1)
  assert.equal(state.announcementConfigured.value, false)
  app.unmount()
})

test('continues polling every tick while a previous request is still pending', async (t) => {
  let deliver
  const delayed = new Promise((resolve) => { deliver = resolve })
  const { app, calls, ticks } = setup(t, 'alarm-kiosk', { next: [() => delayed] })
  ticks[0]()
  await flush()
  assert.equal(calls.filter(({ url }) => url.endsWith('/next')).length, 2)
  deliver(new Response(null, { status: 204 }))
  await flush()
  app.unmount()
})

test('polls during playback, plays queued audio in order and reports completion', async (t) => {
  const { app, state, calls, audios, ticks } = setup(t, 'kiosk-1', {
    next: [wav('first'), wav('second'), new Response(null, { status: 204 })],
  })
  await flush()
  assert.equal(audios.length, 1)
  assert.deepEqual(calls[0].init.headers, { 'X-Tenant': 'tenant-a', 'X-Announcement-Client': 'kiosk-1' })
  assert.equal(calls[0].init.method, 'POST')

  ticks[0]()
  await flush()
  ticks[0]()
  await flush()
  assert.equal(calls.filter(({ url }) => url.endsWith('/next')).length, 3)
  assert.equal(audios.length, 1)

  audios[0].onended()
  await flush()
  assert.equal(audios.length, 2)
  const firstFinish = calls.find(({ url }) => url === '/api/v1/announcements/first/finish?success=true')
  assert.ok(firstFinish)
  assert.equal(firstFinish.init.method, 'POST')
  assert.deepEqual(firstFinish.init.headers, { 'X-Tenant': 'tenant-a', 'X-Announcement-Client': 'kiosk-1' })
  audios[1].onended()
  await flush()
  assert.ok(calls.some(({ url }) => url === '/api/v1/announcements/second/finish?success=true'))
  assert.equal(state.announcementError.value, null)
  app.unmount()
})

for (const [status, message] of [
  [403, /Client-ID stimmt nicht/],
  [404, /Mandant unbekannt oder Ansagen deaktiviert/],
]) {
  test(`shows a meaningful error for HTTP ${status}`, async (t) => {
    const { app, state } = setup(t, 'alarm-kiosk', { next: [new Response(null, { status })] })
    await flush()
    assert.match(state.announcementError.value, message)
    app.unmount()
  })
}

test('reports autoplay failure and retries a failed finish request', async (t) => {
  const { app, state, calls, ticks } = setup(t, 'kiosk-1', {
    next: [wav('first')],
    finishes: [new Response(null, { status: 503 }), new Response(null, { status: 200 })],
    rejectPlayback: true,
  })
  await flush()
  assert.match(state.announcementError.value, /Autoplay blockiert/)
  assert.match(state.announcementError.value, /Ansage-Abschluss fehlgeschlagen/)
  assert.equal(calls.filter(({ url }) => url.includes('/finish?success=false')).length, 1)

  ticks[0]()
  await flush()
  assert.equal(calls.filter(({ url }) => url.includes('/finish?success=false')).length, 2)
  assert.match(state.announcementError.value, /Autoplay blockiert/)
  assert.doesNotMatch(state.announcementError.value, /Ansage-Abschluss fehlgeschlagen/)
  app.unmount()
})

test('reports a late announcement as failed after the view is unmounted', async (t) => {
  let deliver
  const delayed = new Promise((resolve) => { deliver = resolve })
  const { app, calls, audios } = setup(t, 'kiosk-1', { next: [() => delayed] })
  app.unmount()
  deliver(wav('late'))
  await flush()
  assert.equal(audios.length, 0)
  assert.ok(calls.some(({ url }) => url === '/api/v1/announcements/late/finish?success=false'))
})

test('reports interrupted playback as failed when the view is unmounted', async (t) => {
  const { app, calls, audios } = setup(t, 'kiosk-1', { next: [wav('interrupted')] })
  await flush()
  assert.equal(audios.length, 1)
  app.unmount()
  await flush()
  assert.ok(calls.some(({ url }) => url === '/api/v1/announcements/interrupted/finish?success=false'))
})

test('reports malformed audio as failed instead of playing it', async (t) => {
  const response = new Response('not audio', {
    status: 200,
    headers: { 'X-Announcement-Id': 'invalid', 'Content-Type': 'text/plain' },
  })
  const { app, state, calls, audios } = setup(t, 'kiosk-1', { next: [response] })
  await flush()
  assert.equal(audios.length, 0)
  assert.match(state.announcementError.value, /keine WAV-Audiodatei/)
  assert.ok(calls.some(({ url }) => url === '/api/v1/announcements/invalid/finish?success=false'))
  app.unmount()
})
