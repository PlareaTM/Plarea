import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { api } from '../server/api.ts'
import { localStore } from '../server/store.ts'
import { add, today } from '../src/model.ts'

const env = { DEMO_PHONE: randomUUID(), DEMO_CODE: randomUUID(), DEMO_ADMIN: randomUUID(), DEMO_PASSWORD: randomUUID() }
const origin = 'https://demo.example'
function client(store) {
  let cookie = ''
  return async (body, from = origin) => {
    const req = {
      method: body ? 'POST' : 'GET',
      headers: { host: 'demo.example', origin: from, 'content-type': 'application/json', cookie },
      body,
    }
    const headers = {}
    const res = {
      statusCode: 200,
      setHeader: (key, value) => (headers[key] = value),
      end: (result) => (res.data = JSON.parse(result)),
    }
    // A new handler on every call simulates distinct function instances.
    await api(env, store, true)(req, res)
    if (headers['Set-Cookie']) {
      assert.match(headers['Set-Cookie'], /HttpOnly; SameSite=Strict; Path=\/; Secure/)
      cookie = headers['Set-Cookie'].split(';')[0]
    }
    return { status: res.statusCode, ...res.data }
  }
}
const login = { action: 'login', phone: env.DEMO_PHONE, code: env.DEMO_CODE }
const slot = { action: 'request', venue: 3, field: 1, start: 17, end: 18, day: add(today(), 10), rate: 60 }

test('Отдельные сессии по HTTPS сохраняются между обработчиками, решение видно игроку', async () => {
  const store = localStore(true)
  const player = client(store), admin = client(store)
  assert.equal((await player(login, 'http://demo.example')).status, 400)
  assert.equal((await player(login, 'https://other.example')).status, 400)
  assert.equal((await player(login)).status, 200)
  const { id } = await player(slot)
  assert.ok(id)
  assert.equal((await admin({ action: 'login', role: 'admin', login: env.DEMO_ADMIN, password: env.DEMO_PASSWORD })).status, 200)
  const queue = await admin()
  assert.equal(queue.player, false)
  assert.equal(queue.bookings.find(b => b.id === id).status, 'pending')
  const decision = { action: 'decide', id, accept: true }
  assert.equal((await player(decision)).status, 400)
  assert.equal((await admin(decision)).status, 200)
  const view = await player()
  assert.equal(view.admin, false)
  assert.equal(view.sessions, undefined)
  assert.equal(view.bookings.find(b => b.id === id).status, 'confirmed')
  await player({ action: 'logout' })
  assert.equal((await player()).player, false)
  assert.equal((await admin()).admin, true)
})
test('Конкурирующие записи повторяют проверку и сохраняют заявки на разные корты', async () => {
  const player = client(localStore(true))
  await player(login)
  const results = await Promise.all([player(slot), player(slot), player({ ...slot, field: 2 })])
  assert.deepEqual(results.map(r => r.status), [200, 400, 200])
  assert.equal((await player()).bookings.filter(b => b.day === slot.day).length, 2)
})
