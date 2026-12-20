export const venues = [
  {
    name: 'Манеж «Титан»',
    sport: 'Футбол',
    format: '5×5, 8×8',
    rating: '4.9',
    reviews: 128,
    rate: 75,
    field: 'Поле № 1',
  },
  {
    name: 'Tennis Club Минск',
    sport: 'Теннис',
    format: '1 корт',
    rating: '4.8',
    reviews: 64,
    rate: 40,
    field: 'Корт № 1',
  },
  {
    name: 'Arena Sport',
    sport: 'Баскетбол',
    format: '1 площадка',
    rating: '4.7',
    reviews: 92,
    rate: 50,
    field: 'Площадка № 1',
  },
  {
    name: 'Padel Space',
    sport: 'Падел',
    format: '2 корта',
    rating: '4.9',
    reviews: 37,
    rate: 60,
    field: 'Корт № 1',
  },
].map((v, id) => ({ ...v, id, open: 8, close: 23, step: 60, city: 'Минск' }))
export type Venue = (typeof venues)[number]
export type Slot = { venue: number; day: string; start: number; end: number; field: number }
export type Booking = Slot & {
  id: string
  name: string
  status: 'pending' | 'confirmed' | 'rejected' | 'blocked'
  source: 'site' | 'manual'
  rate: number
  phone?: string
  note?: string
  repeat?: boolean
  mine?: boolean
}
export type Game = {
  id: string
  title: string
  sport: string
  venue: string
  day: string
  start: number
  count: number
  limit: number
  price: number
  joined?: boolean
  own?: boolean
}
export type State = { venues: Venue[]; bookings: Booking[]; games: Game[]; favorites: number[] }
export type View = State & { admin: boolean; player: boolean }
export const fieldName = (v: Venue, f: number) => v.field.replace('1', String(f))
export const fields = (v: Venue) => (v.id === 3 ? [1, 2] : [1])
export const durations = [1, 1.5, 2, 2.5, 3]
export const validHour = (h: number) => Number.isFinite(h) && Number.isInteger(h * 2) && h >= 0 && h < 24
export const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (h: number) => pad(Math.floor(h)) + ':' + pad((h % 1) * 60)
export const time = (b: Pick<Slot, 'start' | 'end'>) => clock(b.start) + ' – ' + clock(b.end)
export const money = (n: number) =>
  n.toLocaleString('ru-RU', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }) + ' BYN'
export const bookingCost = (rate: number, hours: number) =>
  Math.round(Math.round(rate * 100) * hours) / 100
export const total = (b: Booking) => bookingCost(b.rate, b.end - b.start)
export const now = () => new Date(Date.now() + 3 * 3600000)
export const today = () => now().toISOString().slice(0, 10)
export const date = (day: string) => new Date(day + 'T12:00:00Z')
export const add = (day: string, n: number) =>
  new Date(+date(day) + n * 86400000).toISOString().slice(0, 10)
export const validDate = (day: string) =>
  typeof day === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  Number.isFinite(+date(day)) &&
  add(day, 0) === day
export const monday = (d: string) => add(d, -((date(d).getUTCDay() + 6) % 7))
export const label = (d: string, weekday = false) =>
  date(d)
    .toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      weekday: weekday ? 'short' : undefined,
      timeZone: 'UTC',
    })
    .replace(/^./, (s) => s.toUpperCase())
export const relative = (d: string) =>
  d === today() ? 'Сегодня' : d === add(today(), 1) ? 'Завтра' : label(d)
export const past = (d: string, h: number) =>
  Date.parse(d + 'T00:00:00+03:00') + h * 3600000 <= Date.now()
export const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step)
export function available(bookings: Booking[], slot: Slot) {
  return !bookings.some(
    (b) =>
      b.status !== 'rejected' &&
      b.day === slot.day &&
      b.venue === slot.venue &&
      b.field === slot.field &&
      b.start < slot.end &&
      b.end > slot.start,
  )
}
export function reserve(state: State, b: Booking, until = b.day) {
  const v = state.venues[b.venue]
  if (
    !v ||
    !fields(v).includes(b.field) ||
    !validDate(b.day) ||
    past(b.day, b.start) ||
    !(b.start >= v.open && b.end <= v.close && b.start < b.end) ||
    !validHour(b.start) ||
    !(validHour(b.end) || b.end === 24) ||
    (b.source === 'site' && ((b.start * 60) % v.step !== 0 || !durations.includes(b.end - b.start))) ||
    !(b.rate >= 0 && Number.isFinite(b.rate))
  )
    throw Error('Проверьте дату, часы работы и тариф')
  if (!validDate(until) || until < b.day || until > add(b.day, 366))
    throw Error('Укажите дату окончания в пределах года')
  const batch: Booking[] = []
  for (let day = b.day; day <= until; day = add(day, 7)) {
    const item = { ...b, day, repeat: until !== b.day, id: batch.length ? crypto.randomUUID() : b.id }
    if (!available(state.bookings, item))
      throw Error(label(day) + ': время уже занято. Выберите другое время.')
    batch.push(item)
  }
  state.bookings.push(...batch)
  return batch.length
}
export function decide(state: State, id: string, accept: boolean) {
  const b = state.bookings.find((x) => x.id === id)
  if (!b || b.status !== 'pending') throw Error('Заявка уже обработана')
  b.status = accept ? 'confirmed' : 'rejected'
}
