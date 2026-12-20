import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Settings, ChartPie, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useApp, Brand, Photo, Logout, Choose, Row, Status, Modal, Day, Icon } from './ui'
import {
  add,
  clock,
  date,
  fieldName,
  fields,
  label,
  monday,
  money,
  now,
  past,
  range,
  time,
  today,
  total,
  type Booking,
  type Venue,
} from './model'
import { Editor, Inspect, SettingsForm } from './editor'
const links = [
  ['', 'Календарь'],
  ['bookings', 'Бронирования'],
  ['stats', 'Статистика'],
  ['settings', 'Настройки'],
]
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const source = (b: Booking) =>
  b.status === 'blocked' ? 'Закрыто' : b.source === 'manual' ? 'Вручную' : 'Plarea'
type Open = (b: Booking) => void
type New = (day: string, h: number) => void
export function Admin() {
  const { data } = useApp(),
    loc = useLocation(),
    tab = loc.pathname.split('/')[2]?.toLowerCase() || ''
  const [venue, setVenue] = useState(0),
    [field, setField] = useState(1),
    [day, setDay] = useState(today()),
    [period, setPeriod] = useState(() => (window.innerWidth < 700 ? 'День' : 'Неделя')),
    [filter, setFilter] = useState('Все источники')
  const [draft, setDraft] = useState<{ day: string; h: number }>(),
    [selected, select] = useState(''),
    [queue, setQueue] = useState(false)
  const v = data.venues[venue],
    items = data.bookings.filter((b) => b.venue === venue),
    pending = data.bookings
      .filter((b) => b.status === 'pending')
      .sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start)
  const chosen = data.bookings.find((b) => b.id === selected)
  const create: New = (day, h) => setDraft({ day, h })
  const open: Open = (b) => {
    if (queue) setFilter('Все источники')
    setVenue(b.venue)
    setField(b.field)
    setDay(b.day)
    setQueue(false)
    select(b.id)
  }
  function switchVenue(s: string) {
    setVenue(data.venues.findIndex((v) => v.name === s))
    setField(1)
  }
  const title = links.find(([key]) => tab === key)?.[1] ?? 'Раздел не найден'
  const agenda = items
    .filter((b) => b.day === day && (filter === 'Все источники' || source(b) === filter))
    .sort((a, b) => a.start - b.start)
  const dateForNew = day < today() || past(day, v.close - 0.5) ? add(today(), 1) : day
  return (
    <div className="admin">
      <aside>
        <Brand />
        <small>Площадка</small>
        <Choose
          name="Площадка"
          icon={<Icon name="pin" />}
          value={v.name}
          options={data.venues.map((v) => v.name)}
          onChange={switchVenue}
        />
        <nav>
          {links.map(([key, t], i) => (
            <NavLink key={key} end to={'/admin' + (key ? '/' + key : '')}>
              {[<Icon name="calendar" />, <Icon name="check" />, <ChartPie />, <Settings />][i]}
              {t}
            </NavLink>
          ))}
        </nav>
        <div className="admin-user">
          <Photo id={7} />
          <div>
            Алексей<small>Администратор</small>
          </div>
          <Logout admin />
        </div>
      </aside>
      <main>
        <div className="line top">
          <h2>{tab ? title : 'Календарь бронирований'}</h2>
          {!tab && (
            <Choose
              name="Поле"
              value={fieldName(v, field) + (venue === 0 ? ' · 5 × 5' : '')}
              options={fields(v).map((i) => fieldName(v, i) + (venue === 0 ? ' · 5 × 5' : ''))}
              onChange={(s) => setField(s.endsWith('2') ? 2 : 1)}
              icon={<Icon name="ball" />}
            />
          )}
          {(!tab || tab === 'bookings') && (
            <button
              className="primary"
              onClick={() =>
                create(
                  dateForNew,
                  Math.min(
                    v.close - 0.5,
                    Math.max(
                      v.open,
                      16,
                      dateForNew === today()
                        ? Math.floor((now().getUTCHours() + now().getUTCMinutes() / 60) * 2) / 2 + 0.5
                        : 0,
                    ),
                  ),
                )
              }
            >
              <Icon name="plus" />
              Создать бронь
            </button>
          )}
        </div>
        {!tab && (
          <Calendar
            {...{ day, setDay, period, setPeriod, v, open, create }}
            items={items.filter((b) => b.field === field && b.status !== 'rejected')}
            queue={
              <button className="queue" onClick={() => setQueue(true)}>
                Заявки · {pending.length}
              </button>
            }
          />
        )}
        {tab === 'bookings' && (
          <>
            <div className="filters">
              <Day value={day} onChange={setDay} />
              <Choose
                name="Источник"
                value={filter}
                options={['Все источники', 'Plarea', 'Вручную', 'Закрыто']}
                onChange={setFilter}
              />
              <button onClick={() => setQueue(true)}>Заявки · {pending.length}</button>
            </div>
            <BookingList list={agenda} open={open} />
          </>
        )}
        {tab === 'stats' && <Stats items={items} />}
        {tab === 'settings' && <SettingsForm key={venue} v={v} />}
      </main>
      {queue && (
        <Modal drawer close={() => setQueue(false)}>
          <div className="line">
            <h2>Заявки</h2>
            <button className="icon" aria-label="Закрыть" onClick={() => setQueue(false)}>
              <X />
            </button>
          </div>
          {!pending.length && <p>Все заявки обработаны</p>}
          {pending.map((b) => (
            <button className="request" key={b.id} onClick={() => open(b)}>
              <div>
                {data.venues[b.venue].name} · {b.name}
                <small>
                  {label(b.day, true)} · {time(b)}
                </small>
              </div>
              <ChevronRight />
            </button>
          ))}
        </Modal>
      )}
      {draft && (
        <Editor
          {...{ v, field }}
          initial={draft}
          close={() => setDraft(undefined)}
          saved={(day, f) => {
            setDraft(undefined)
            setDay(day)
            setField(f)
            setFilter('Все источники')
          }}
        />
      )}
      {chosen && <Inspect b={chosen} v={v} close={() => select('')} />}
    </div>
  )
}
function Calendar({
  day,
  setDay,
  period,
  setPeriod,
  v,
  open,
  create,
  items,
  queue,
}: {
  day: string
  setDay: (s: string) => void
  period: string
  setPeriod: (s: string) => void
  v: Venue
  open: Open
  create: New
  items: Booking[]
  queue: React.ReactNode
}) {
  const month = period === 'Месяц',
    week = period === 'Неделя',
    first = month ? day.slice(0, 8) + '01' : week ? monday(day) : day
  const days = range(0, month ? 42 : week ? 7 : 1).map((i) => add(month ? monday(first) : first, i))
  const shift = (i: number) => {
    if (!month) return setDay(add(day, i * (week ? 7 : 1)))
    const dt = date(first)
    dt.setUTCMonth(dt.getUTCMonth() + i)
    setDay(dt.toISOString().slice(0, 10))
  }
  const title = month
    ? date(first).toLocaleDateString('ru', { month: 'long', year: 'numeric' })
    : week
      ? (first.slice(0, 7) === days[6].slice(0, 7)
          ? Number(first.slice(-2)) + '–'
          : label(first) + ' – ') + label(days[6])
      : label(first, true)
  const ref = useRef<HTMLDivElement>(null)
  const from = Math.min(v.open, ...items.map((b) => Math.floor(b.start))),
    to = Math.max(v.close, ...items.map((b) => Math.ceil(b.end)))
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = Math.max(0, 13 - from) * 64
  }, [from, period, v.id])
  const current = now().getUTCHours() + now().getUTCMinutes() / 60
  return (
    <>
      <div className="line toolbar">
        <div className="pager">
          <button aria-label="Назад" onClick={() => shift(-1)}>
            <ChevronLeft />
          </button>
          <strong>{title}</strong>
          <button aria-label="Вперёд" onClick={() => shift(1)}>
            <ChevronRight />
          </button>
          <button onClick={() => setDay(today())}>Сегодня</button>
        </div>
        <div className="segment">
          {['День', 'Неделя', 'Месяц'].map((t) => (
            <button key={t} className={period === t ? 'primary' : ''} onClick={() => setPeriod(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="line legend">
        <div>
          <span>Вручную</span>
          <span>С Plarea</span>
          <span>Ждёт ответа</span>
          <span>Закрыто</span>
        </div>
        {queue}
      </div>
      {month ? (
        <div className="month">
          {weekdays.map((d) => (
            <small key={d}>{d}</small>
          ))}
          {days.map((d) => (
            <button
              key={d}
              className={d === today() ? 'active' : d.slice(0, 7) !== day.slice(0, 7) ? 'muted' : ''}
              onClick={() => {
                setDay(d)
                setPeriod('День')
              }}
            >
              {Number(d.slice(-2))}
              <small>{items.filter((b) => b.day === d).length || '–'}</small>
            </button>
          ))}
        </div>
      ) : (
        <div className="timeline" ref={ref}>
          <div className={week ? 'week' : 'single'}>
            <div className="hours">
              <div className="colhead">Минск</div>
              {range(from, to).map((h) => (
                <small key={h}>{clock(h)}</small>
              ))}
            </div>
            {days.map((d) => (
              <div className={'col ' + (d === today() ? 'current' : '')} key={d}>
                <button
                  className="colhead"
                  onClick={() => {
                    setDay(d)
                    setPeriod('День')
                  }}
                >
                  {weekdays[(date(d).getUTCDay() + 6) % 7]} <span>{Number(d.slice(-2))}</span>
                </button>
                {range(from, to, 0.5).map((h) => (
                  <button
                    className="cell"
                    key={h}
                    aria-label={label(d) + ' ' + clock(h)}
                    disabled={
                      h < v.open ||
                      h >= v.close ||
                      past(d, h) ||
                      items.some((b) => b.day === d && h >= b.start && h < b.end)
                    }
                    onClick={() => create(d, h)}
                  />
                ))}
                {items
                  .filter((b) => b.day === d)
                  .map((b) => (
                    <button
                      key={b.id}
                      className={'event ' + b.source + ' ' + b.status}
                      style={{ top: 68 + (b.start - from) * 64 + 3, height: (b.end - b.start) * 64 - 6 }}
                      onClick={() => open(b)}
                    >
                      <strong>{b.name}</strong>
                      {b.end - b.start >= 1 && <small>{time(b)}</small>}
                      {b.end - b.start >= 1.5 && (
                        <small>
                          {b.repeat ? 'Еженедельно' : b.status === 'pending' ? 'Ждёт ответа' : source(b)}
                        </small>
                      )}
                    </button>
                  ))}
                {d === today() && current >= from && current < to && (
                  <div className="now" style={{ top: 68 + (current - from) * 64 }} />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
function BookingList({ list, open }: { list: Booking[]; open: Open }) {
  const ok = list.filter((b) => b.status === 'confirmed')
  return (
    <div className="table">
      <div>
        <strong>Время</strong>
        <strong>Клиент</strong>
        <strong>Источник</strong>
        <strong>Сумма</strong>
        <strong>Статус</strong>
      </div>
      {list.map((b) => (
        <button key={b.id} onClick={() => open(b)}>
          <span>{time(b)}</span>
          <span>{b.name}</span>
          <span>{source(b)}</span>
          <span>{money(total(b))}</span>
          <Status b={b} />
        </button>
      ))}
      {!list.length && <p>На эту дату записей нет</p>}
      <div className="line">
        <span>
          Подтверждено · {ok.length}　{ok.reduce((n, b) => n + b.end - b.start, 0)} ч
        </span>
        <strong>{money(ok.reduce((s, b) => s + total(b), 0))}</strong>
      </div>
    </div>
  )
}
function Stats({ items }: { items: Booking[] }) {
  const [length, setLength] = useState(7),
    days = range(1 - length, 1).map((n) => add(today(), n))
  const ok = items.filter((b) => b.status === 'confirmed' && days.includes(b.day))
  const amounts = days.map((d) => ok.filter((b) => b.day === d).reduce((s, b) => s + total(b), 0))
  return (
    <>
      <select aria-label="Период" value={length} onChange={(e) => setLength(+e.target.value)}>
        <option value="7">За 7 дней</option>
        <option value="30">За 30 дней</option>
      </select>
      <div className="metrics">
        {[
          ['Выручка', money(amounts.reduce((x, y) => x + y, 0))],
          ['Бронирования', ok.length],
          ['Забронировано', ok.reduce((n, b) => n + b.end - b.start, 0) + ' ч'],
        ].map(([k, v]) => (
          <div key={k} className="panel">
            <p>{k}</p>
            <h2>{v}</h2>
          </div>
        ))}
      </div>
      <div className="chart panel">
        <h3>Выручка по дням, BYN</h3>
        <section>
          {days.map((d, i) => (
            <div key={d}>
              <strong>{amounts[i].toLocaleString('ru-RU', { maximumFractionDigits: 2 })}</strong>
              <div style={{ height: (220 * amounts[i]) / Math.max(...amounts, 1) }} />
              <small>{label(d).slice(0, 6)}</small>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
