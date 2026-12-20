import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { decide, past, reserve, validDate, validHour, type Booking } from '../src/model.ts'
import { Conflict, type Store } from './store.ts'

const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const lifetime = 24 * 60 * 60

export function api(env: NodeJS.ProcessEnv, store: Store, secure = false) {
  return async (req: IncomingMessage & { body?: unknown }, res: ServerResponse) => {
    let accessingStore = false
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (
        req.method !== 'GET' &&
        (req.method !== 'POST' ||
          req.headers['content-type'] !== 'application/json' ||
          req.headers.origin !== (secure ? 'https://' : 'http://') + req.headers.host)
      )
        throw Error('Недопустимый запрос')
      let body = ''
      if (req.method === 'POST') {
        if (req.body !== undefined) {
          body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body)
        } else {
          for await (const part of req) {
            body += part
            if (body.length > 10000) throw Error('Слишком много данных')
          }
        }
        if (body.length > 10000) throw Error('Слишком много данных')
      }
      const p = JSON.parse(body || '{}')
      if (!p || typeof p !== 'object') throw Error('Недопустимый запрос')
      // Recheck authentication and booking availability after a competing write.
      async function apply(retries: number): Promise<void> {
        accessingStore = true
        const snapshot = await store.read(req.method === 'POST')
        accessingStore = false
        const { state, sessions } = snapshot
        const now = Date.now()
        for (const [hash, session] of Object.entries(sessions)) {
          if (session.expires <= now) delete sessions[hash]
        }
        const cookies = Object.fromEntries((req.headers.cookie || '').split('; ').map((x) => x.split('=')))
        const auth = (role: 'admin' | 'player') =>
          sessions[digest(cookies['plarea_' + role] || '')]?.role === role
        const admin = auth('admin'),
          player = auth('player')
        const requireAccess = (yes: boolean) => {
          if (!yes) throw Error('Войдите в аккаунт')
        }
        if (req.method === 'POST') {
          const data = structuredClone(state)
          const id = crypto.randomUUID()
          let cookie = ''
          let count = 0
          if (
            ['favorite', 'manual', 'request', 'settings', 'game'].includes(p.action) &&
            (!Number.isInteger(p.venue) || !data.venues[p.venue])
          )
            throw Error('Площадка не найдена')
          switch (p.action) {
            case 'login':
            case 'logout': {
              const role = p.role === 'admin' ? 'admin' : 'player'
              const key = 'plarea_' + role
              const login = p.action === 'login'
              if (login) {
                const valid =
                  role === 'admin'
                    ? env.DEMO_ADMIN &&
                      p.login === env.DEMO_ADMIN &&
                      env.DEMO_PASSWORD &&
                      p.password === env.DEMO_PASSWORD
                    : env.DEMO_PHONE &&
                      p.phone === env.DEMO_PHONE &&
                      env.DEMO_CODE &&
                      p.code === env.DEMO_CODE
                if (!valid)
                  throw Error(role === 'admin' ? 'Неверный логин или пароль' : 'Неверный номер или код')
                sessions[digest(id)] = { role, expires: now + lifetime * 1000 }
              }
              delete sessions[digest(cookies[key] || '')]
              cookie = key + '=' + (login ? id : '') +
                '; Max-Age=' + (login ? lifetime : 0) +
                '; HttpOnly; SameSite=Strict; Path=/' + (secure ? '; Secure' : '')
              break
            }
            case 'favorite': {
              requireAccess(player)
              const saved = data.favorites.includes(p.venue)
              const next = p.saved ?? !saved
              if (next !== saved)
                data.favorites = next
                  ? [...data.favorites, p.venue]
                  : data.favorites.filter((v) => v !== p.venue)
              break
            }
            case 'request':
            case 'manual': {
              const manual = p.action === 'manual'
              requireAccess(manual ? admin : player)
              const v = data.venues[p.venue]
              const blocked = manual && p.blocked
              const b: Booking = {
                id,
                venue: v.id,
                field: p.field,
                day: p.day,
                start: p.start,
                end: p.end,
                name: manual
                  ? String(p.name || '')
                      .trim()
                      .slice(0, 70)
                  : 'Алексей',
                rate: blocked ? 0 : manual ? p.rate : v.rate,
                source: manual ? 'manual' : 'site',
                status: blocked ? 'blocked' : manual ? 'confirmed' : 'pending',
                mine: !manual,
                phone: manual ? String(p.phone || '').slice(0, 30) : env.DEMO_PHONE,
                note: manual ? String(p.note || '').slice(0, 300) : '',
              }
              if (!b.name) throw Error('Укажите имя или причину закрытия')
              if (!manual && p.rate !== v.rate) throw Error('Тариф изменился. Обновите страницу.')
              count = reserve(data, b, manual ? p.until : undefined)
              break
            }
            case 'unblock':
              requireAccess(admin)
              if (!data.bookings.some((b) => b.id === p.id && b.status === 'blocked'))
                throw Error('Время уже открыто')
              data.bookings = data.bookings.filter((b) => b.id !== p.id || b.status !== 'blocked')
              break
            case 'decide':
              requireAccess(admin)
              decide(data, p.id, p.accept === true)
              break
            case 'settings': {
              requireAccess(admin)
              const { open, close, step, rate } = p
              const name = typeof p.name === 'string' ? p.name.trim() : ''
              const format = typeof p.format === 'string' ? p.format.trim() : ''
              if (
                !name ||
                name.length > 55 ||
                !format ||
                format.length > 45 ||
                !(rate > 0 && rate < 100000 && Number.isFinite(rate)) ||
                ![open, close].every(Number.isInteger) ||
                !(open >= 0 && close <= 24 && open < close) ||
                ![30, 60].includes(step)
              )
                throw Error('Проверьте название, часы работы и тариф')
              const venue = data.venues[p.venue]
              if (
                data.venues.some((v) => v.id !== venue.id && v.name.toLowerCase() === name.toLowerCase())
              )
                throw Error('Площадка с таким названием уже есть')
              for (const game of data.games) {
                if (game.venue !== venue.name) continue
                if (game.title === game.sport + ' · ' + venue.name) game.title = game.sport + ' · ' + name
                game.venue = name
              }
              Object.assign(venue, { name, format, open, close, step, rate })
              break
            }
            case 'join': {
              requireAccess(player)
              const g = data.games.find((g) => g.id === p.id)
              if (!g || g.joined || g.count >= g.limit || past(g.day, g.start))
                throw Error('Игра уже недоступна')
              g.joined = true
              g.count++
              break
            }
            case 'game': {
              requireAccess(player)
              const { day, start, limit, price } = p,
                v = data.venues[p.venue]
              if (
                !v ||
                !Number.isInteger(limit) ||
                limit < 2 ||
                limit > 100 ||
                !Number.isFinite(price) ||
                price < 0 ||
                !validDate(day) ||
                !validHour(start) ||
                (start * 60) % v.step !== 0 ||
                past(day, start) ||
                !(start >= v.open && start < v.close)
              )
                throw Error('Проверьте параметры игры')
              data.games.push({
                id,
                title: v.sport + ' · ' + v.name,
                sport: v.sport,
                venue: v.name,
                day,
                start,
                limit,
                count: 1,
                price,
                joined: true,
                own: true,
              })
              break
            }
            default:
              throw Error('Действие недоступно')
          }
          if (!cookie) snapshot.state = data
          accessingStore = true
          if (p.action !== 'logout' || (p.role === 'admin' ? admin : player)) {
            try {
              await store.write(snapshot)
            } catch (error) {
              if (error instanceof Conflict && retries > 0) return apply(retries - 1)
              throw error
            }
          }
          accessingStore = false
          if (cookie) res.setHeader('Set-Cookie', cookie)
          res.end(JSON.stringify({ id: p.action === 'login' ? undefined : id, count }))
          return
        }
        const bookings = state.bookings.map((b) =>
          admin
            ? b
            : player && b.mine
              ? { ...b, phone: undefined }
              : {
                  venue: b.venue,
                  field: b.field,
                  day: b.day,
                  start: b.start,
                  end: b.end,
                  status: b.status,
                },
        )
        res.end(
          JSON.stringify({
            ...state,
            admin,
            player,
            bookings,
            favorites: player ? state.favorites : [],
            games: state.games.map((g) => (player ? g : { ...g, joined: false, own: false })),
          }),
        )
      }
      await apply(2)
    } catch (e) {
      if (e instanceof Conflict) {
        res.statusCode = 409
        res.end(JSON.stringify({ error: 'Данные изменились. Проверьте расписание и повторите действие.' }))
        return
      }
      if (accessingStore) {
        console.error('Storage error', e instanceof Error ? e.name : 'unknown')
        res.statusCode = 503
        res.end(JSON.stringify({ error: 'Хранилище временно недоступно. Попробуйте ещё раз.' }))
        return
      }
      res.statusCode = 400
      res.end(JSON.stringify({ error: e instanceof Error ? e.message : 'Ошибка запроса' }))
    }
  }
}
