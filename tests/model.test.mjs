import { test } from 'node:test'
import assert from 'node:assert/strict'
import { available, reserve, decide, add, today, venues, total } from '../src/model.ts'
const base = {
  day: add(today(), 1),
  venue: 0,
  field: 1,
  start: 18,
  end: 19.5,
  status: 'pending',
  rate: 75,
  id: 'test',
  source: 'site',
  name: 'Игрок',
}
const init = () => ({ venues, bookings: [], games: [], favorites: [] })
test('Заявка удерживает время до отказа', () => {
  const s = init()
  reserve(s, base)
  assert.equal(total(base), 112.5)
  assert.equal(available(s.bookings, { ...base, start: 19 }), false)
  assert.equal(available(s.bookings, { ...base, start: 19.5, end: 20 }), true)
  assert.equal(available(s.bookings, { ...base, venue: 1 }), true)
  decide(s, base.id, false)
  assert.equal(available(s.bookings, base), true)
  assert.throws(() => decide(s, base.id, true))
})
test('Подтверждённое время занято', () => {
  const s = init()
  reserve(s, base)
  decide(s, base.id, true)
  assert.throws(() => reserve(s, base))
  assert.equal(s.bookings[0].status, 'confirmed')
})
test('Серия проверяется целиком, включая последнюю дату', () => {
  const s = init(),
    last = add(base.day, 21)
  reserve(s, { ...base, day: last, status: 'blocked' })
  assert.throws(() => reserve(s, base, last))
  assert.equal(s.bookings.length, 1)
  assert.equal(reserve(init(), base, last), 4)
})
test('Даты в прошлом, выход за часы работы и пустые интервалы отклоняются', () => {
  for (const slot of [{ day: add(today(), -1) }, { end: 24 }, { start: 7 }, { end: 18 }, { field: 3 }]) {
    assert.throws(() => reserve(init(), { ...base, ...slot }))
  }
})
test('Разные корты независимы, смежные часы доступны', () => {
  const state = init()
  const first = { ...base, venue: 3 }
  reserve(state, first)
  reserve(state, { ...first, field: 2, id: 'court2' })
  assert.equal(available(state.bookings, { ...first, start: 17, end: 18 }), true)
  assert.equal(available(state.bookings, { ...first, field: 2, start: 19, end: 20 }), false)
})
test('Шаг площадки, ввод времени и длительность проверяются до записи', () => {
  const state = init()
  for (const slot of [
    { day: '2031-02-29' },
    { start: 18.5 },
    { end: 18.5 },
    { start: 18.25 },
    { end: 22 },
    { start: '18' },
  ]) {
    assert.throws(() => reserve(state, { ...base, ...slot }))
  }
  assert.equal(state.bookings.length, 0)
  state.venues = venues.map((v) => ({ ...v, step: 30 }))
  reserve(state, { ...base, start: 18.5 })
  assert.equal(state.bookings.length, 1)
})
test('Стоимость брони округляется до копеек', () => {
  assert.equal(total({ ...base, rate: 25.01 }), 37.52)
})
