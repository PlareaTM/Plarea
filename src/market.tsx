import { useState } from 'react'
import { Link, useNavigate, useSearchParams, useParams } from 'react-router-dom'
import { Clock3 } from 'lucide-react'
import {
  add,
  today,
  available,
  bookingCost,
  durations,
  validDate,
  validHour,
  fields,
  fieldName,
  label,
  past,
  range,
  clock,
  money,
  time,
  total,
  type Venue,
  type Slot,
} from './model'
import { useApp, usePlayer, Photo, Choose, Day, Row, Status, Icon } from './ui'
const benefits = [
  ['check', 'Быстрое бронирование', 'Пара кликов — и площадка твоя'],
  ['user', 'Поиск игроков', 'Собирай команду на игру'],
  ['calendar', 'Удобный календарь', 'Для команд и площадок'],
  ['heart', 'Проверенные площадки', 'Реальные отзывы и рейтинги'],
]
const all = 'Все виды спорта'
const query = (day: string, start: number, duration: number, field = 1) =>
  '?day=' + day + '&start=' + start + '&duration=' + duration + '&field=' + field
function useFilters() {
  const [p] = useSearchParams()
  const day = p.get('day') ?? add(today(), 1)
  const start = Number(p.get('start') ?? 18)
  const duration = Number(p.get('duration') ?? 1)
  const field = Number(p.get('field') ?? 1)
  const valid = validDate(day) && day >= today() && validHour(start) && durations.includes(duration)
  return {
    valid,
    day: valid ? day : add(today(), 1),
    start: valid ? start : 18,
    duration: valid ? duration : 1,
    field,
    sport: ['Футбол', 'Теннис', 'Баскетбол', 'Падел'].includes(p.get('sport') || '')
      ? p.get('sport')!
      : all,
    filtered: p.has('day'),
  }
}
export function Favorite({ v }: { v: Venue }) {
  const { data, act, notify } = useApp(),
    guard = usePlayer(),
    [busy, setBusy] = useState(false),
    saved = data.favorites.includes(v.id)
  return (
    <button
      aria-pressed={saved}
      aria-label={(saved ? 'Убрать из избранного ' : 'Добавить в избранное ') + v.name}
      className={'favorite ' + (saved ? 'saved' : '')}
      disabled={busy}
      onClick={() =>
        guard(
          async () => {
            setBusy(true)
            try {
              await act({ action: 'favorite', venue: v.id, saved: !saved })
            } catch (error) {
              notify((error as Error).message)
            } finally {
              setBusy(false)
            }
          },
          { action: 'favorite', venue: v.id, saved: true },
        )
      }
    >
      <Icon name="heart" />
    </button>
  )
}
export function Card({ v, to, button = false }: { v: Venue; to?: string; button?: boolean }) {
  const href = to || '/venues/' + v.id
  return (
    <article className="venue">
      <Link className="card" to={href}>
        <div className="relative">
          <Photo id={v.id} />
          <span className="score">
            <b>★</b> {v.rating} ({v.reviews})
          </span>
        </div>
        <section>
          <h3>{v.name}</h3>
          <small>
            {v.sport} · {v.format}
          </small>
          <strong>от {v.rate} BYN/час</strong>
        </section>
      </Link>
      <Favorite v={v} />
      {button && (
        <Link className="btn" to={href}>
          <Icon name="calendar" />
          Выбрать время
        </Link>
      )}
    </article>
  )
}
function Search({ home }: { home: boolean }) {
  const { data } = useApp(),
    nav = useNavigate(),
    f = useFilters()
  const [sport, setSport] = useState(home ? 'Футбол' : f.sport),
    [day, setDay] = useState(f.day),
    [start, setStart] = useState(f.start),
    [duration, setDuration] = useState(home ? 2 : f.duration)
  const options = data.venues.filter((v) => sport === all || sport === v.sport)
  const times = range(0, 24, 0.5).flatMap((h) =>
    durations
      .filter((l) => options.some((v) => h >= v.open && h + l <= v.close && (h * 60) % v.step === 0))
      .map((l) => ({ h, l, text: time({ start: h, end: h + l }) })),
  )
  const selected = times.find((t) => t.h === start && t.l === duration) || times[0]
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault()
        nav('/venues' + query(day, selected.h, selected.l) + '&sport=' + encodeURIComponent(sport))
      }}
    >
      <Choose
        name="Город"
        value="Минск"
        options={['Минск']}
        onChange={() => {}}
        icon={<Icon name="pin" />}
      />
      <Choose
        name="Спорт"
        value={sport}
        options={[all, ...data.venues.map((v) => v.sport)]}
        onChange={setSport}
        icon={<Icon name="ball" />}
      />
      <Day short min={today()} value={day} onChange={setDay} />
      <Choose
        name="Время"
        value={selected?.text || ''}
        options={times.map((t) => t.text)}
        onChange={(value) => {
          const t = times.find((t) => t.text === value)!
          setStart(t.h)
          setDuration(t.l)
        }}
        icon={<Clock3 size={20} />}
      />
      <button className="primary">
        <Icon name="search" />
        Найти
      </button>
    </form>
  )
}
export function Market({ home = false }: { home?: boolean }) {
  const { data } = useApp(),
    f = useFilters(),
    [sort, setSort] = useState('Сначала популярные')
  const free = (v: Venue) =>
    fields(v).find(
      (field) =>
        f.start >= v.open &&
        f.start + f.duration <= v.close &&
        !((f.start * 60) % v.step) &&
        !past(f.day, f.start) &&
        available(data.bookings, {
          day: f.day,
          venue: v.id,
          start: f.start,
          end: f.start + f.duration,
          field,
        }),
    )
  const list = data.venues.filter(
    (v) => home || ((f.sport === all || v.sport === f.sport) && (!f.filtered || free(v))),
  )
  if (!home && sort === 'Сначала дешевле') list.sort((a, b) => a.rate - b.rate)
  if (!home && sort === 'По рейтингу') list.sort((a, b) => Number(b.rating) - Number(a.rating))
  return (
    <main className={'wrap ' + (home ? 'home' : 'catalog')}>
      {home ? (
        <>
          <div className="hero">
            <Photo id={4} />
            <h1>
              Бронируй площадки,
              <br />
              собирай команду,
              <br />
              <em>играй</em>
            </h1>
            <p>Маркетплейс спортивных площадок в Беларуси</p>
          </div>
          <Search home />
          <section className="benefits">
            {benefits.map(([icon, title, sub]) => (
              <div key={title}>
                <Icon name={icon} />
                <div>
                  <strong>{title}</strong>
                  <small>{sub}</small>
                </div>
              </div>
            ))}
          </section>
          <div className="line">
            <h2>Популярные площадки в Минске</h2>
            <Link to="/venues">Смотреть все →</Link>
          </div>
        </>
      ) : (
        <>
          <h2>Площадки в Минске</h2>
          <Search key={JSON.stringify(f)} home={false} />
          <div className="line">
            <h3>
              {list.length} {list.length === 1 ? 'площадка' : list.length ? 'площадки' : 'площадок'}
            </h3>
            <select aria-label="Сортировка" value={sort} onChange={(e) => setSort(e.target.value)}>
              {['Сначала популярные', 'Сначала дешевле', 'По рейтингу'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
        </>
      )}
      {!list.length && (
        <div className="empty">
          На это время свободных площадок нет. <Link to="/venues">Сбросить фильтры</Link>
        </div>
      )}
      <div className="cards">
        {list.map((v) => (
          <Card
            key={v.id}
            v={v}
            button={!home}
            to={'/venues/' + v.id + (home ? '' : query(f.day, f.start, f.duration, free(v)))}
          />
        ))}
      </div>
      {!home && (
        <section className="panel line promo">
          <div>
            <h3>Не хватает игроков?</h3>
            <p>Найдите команду в Минске или создайте свою игру.</p>
          </div>
          <Link className="btn primary" to="/games">
            <Icon name="user" />
            Найти игру
          </Link>
        </section>
      )}
    </main>
  )
}
export function Missing() {
  return (
    <main className="wrap">
      <h2>Страница не найдена</h2>
      <Link to="/">На главную →</Link>
    </main>
  )
}
export function VenuePage({ checkout = false }: { checkout?: boolean }) {
  const { data, act, notify } = useApp(),
    nav = useNavigate(),
    f = useFilters(),
    v = data.venues[Number(useParams().id)]
  const [tab, setTab] = useState(0),
    [day, setDay] = useState(f.day),
    [start, setStart] = useState(f.start),
    [duration, setDuration] = useState(f.duration),
    [field, setField] = useState(f.field),
    [early, setEarly] = useState(start < 14),
    [busy, setBusy] = useState(false)
  if (!v) return <Missing />
  if (!f.valid || !fields(v).includes(field))
    return (
      <main className="wrap">
        <h2>Параметры брони недоступны</h2>
        <Link className="btn new" to={'/venues/' + v.id}>
          Выбрать дату и время заново
        </Link>
      </main>
    )
  const slot: Slot = { venue: v.id, field, day, start, end: start + duration }
  const free = (h: number) =>
    !((h * 60) % v.step) &&
    !past(day, h) &&
    h >= v.open &&
    h + duration <= v.close &&
    available(data.bookings, { ...slot, start: h, end: h + duration })
  const url = '/venues/' + v.id,
    params = query(day, start, duration, field),
    price = money(bookingCost(v.rate, duration))
  if (checkout)
    return (
      <main className="wrap">
        <h2>Подтверждение брони</h2>
        <div className="split checkout">
          <div>
            <Photo id={v.id} />
            <h2>{v.name}</h2>
            <p>
              {v.sport} · {v.format}
            </p>
            <Link className="btn" to={url + params}>
              <Icon name="calendar" />
              Изменить время
            </Link>
          </div>
          <section className="panel details">
            <h3>Ваша бронь</h3>
            <Row title="Дата">{label(day, true)}</Row>
            <Row title="Время">{time(slot)}</Row>
            {fields(v).length > 1 && <Row title="Корт">{fieldName(v, field)}</Row>}
            <Row title="Игрок">Алексей</Row>
            <Row title="Оплата">На площадке</Row>
            <Row title="К оплате">{price}</Row>
            {!free(start) && <p role="alert">Это время уже недоступно. Измените время.</p>}
            <button
              disabled={!free(start) || busy}
              className="primary"
              onClick={async () => {
                setBusy(true)
                try {
                  const result = await act({ action: 'request', ...slot, rate: v.rate })
                  nav('/booking/' + result.id, { replace: true })
                } catch (err) {
                  notify((err as Error).message)
                  setBusy(false)
                }
              }}
            >
              <Icon name="check" />
              Подтвердить за {price}
            </button>
          </section>
        </div>
      </main>
    )
  const first = early || v.close <= 14 ? v.open : Math.max(v.open, 14)
  return (
    <main className="wrap venuePage">
      <Link to="/venues" className="back">
        ←　Все площадки
      </Link>
      <div className="split">
        <div>
          <div className="relative">
            <Photo id={v.id} />
            <Favorite v={v} />
          </div>
          <div className="line">
            <h2>{v.name}</h2>
            <b>
              ★　{v.rating} ({v.reviews})
            </b>
          </div>
          <p>
            {v.sport} · {v.format}
          </p>
          <div className="tabs">
            {['Бронирование', 'О площадке', 'Отзывы (' + v.reviews + ')'].map((t, i) => (
              <button key={t} className={tab === i ? 'active' : ''} onClick={() => setTab(i)}>
                {t}
              </button>
            ))}
          </div>
          {tab === 0 ? (
            <>
              <h3>Условия бронирования</h3>
              <p>Оплата на площадке. Инвентарь можно взять у администратора.</p>
              <p>Приходите за 10 минут до начала игры.</p>
            </>
          ) : tab === 1 ? (
            <>
              <h3>{v.id === 0 ? 'Крытый футбольный манеж' : v.name}</h3>
              <p>
                {v.id === 0
                  ? 'Искусственный газон, раздевалки, душевые и парковка.'
                  : v.sport + ' · ' + v.format}
              </p>
              <p>
                Ежедневно с {clock(v.open)} до {clock(v.close)}.
                {v.id === 0 && ' Вход со стороны парковки.'}
              </p>
            </>
          ) : v.id === 0 ? (
            <>
              <h3>
                Максим　<b>★★★★★</b>
              </h3>
              <p>Хороший газон и яркое освещение. Для игры 5×5 места достаточно.</p>
              <p>12 декабря · Футбол</p>
            </>
          ) : (
            <p>Текстовых отзывов пока нет.</p>
          )}
        </div>
        <aside className="panel slots">
          <h2>Выбрать время</h2>
          <Day min={today()} value={day} onChange={setDay} />
          {fields(v).length > 1 && (
            <Choose
              name="Корт"
              options={fields(v).map((i) => fieldName(v, i))}
              value={fieldName(v, field)}
              onChange={(s) => setField(Number(s.at(-1)))}
            />
          )}
          <div className="line">
            <p>Начало игры</p>
            {v.open < 14 && v.close > 14 && (
              <button className="link" onClick={() => setEarly(!early)}>
                {early ? 'Скрыть утро' : 'Показать утро'}
              </button>
            )}
          </div>
          <div className="times">
            {range(first, v.close, v.step / 60).map((h) => (
              <button
                key={h}
                disabled={!free(h)}
                className={h === start && free(h) ? 'primary' : ''}
                onClick={() => setStart(h)}
              >
                {clock(h)}
              </button>
            ))}
          </div>
          <Row title="Продолжительность">
            <select
              aria-label="Продолжительность"
              value={duration}
              onChange={(e) => setDuration(+e.target.value)}
            >
              {durations.map((h) => (
                <option key={h} value={h}>
                  {h === 1 ? '1 час' : String(h).replace('.', ',') + ' часа'}
                </option>
              ))}
            </select>
          </Row>
          <Row title="Итого">{price}</Row>
          {start < first && free(start) && (
            <p>Для брони на {clock(start)} нажми «Показать утро» или выбери другое время.</p>
          )}
          <button
            className="primary"
            disabled={start < first || !free(start)}
            onClick={() => {
              const next = url + '/checkout' + params
              nav(data.player ? next : '/login?next=' + encodeURIComponent(next))
            }}
          >
            <Icon name="calendar" />
            Забронировать
          </button>
        </aside>
      </div>
    </main>
  )
}
export function Result() {
  const { data } = useApp(),
    { id } = useParams(),
    b = data.bookings.find((b) => b.id === id && b.mine)
  if (!b) return <Missing />
  const v = data.venues[b.venue]
  return (
    <main className="wrap">
      <section className="panel result">
        <Photo id={v.id} />
        <Status b={b} />
        <h2>
          {b.status === 'pending'
            ? 'Заявка отправлена'
            : b.status === 'rejected'
              ? 'Заявка отклонена'
              : 'Площадка ваша!'}
        </h2>
        <p>
          {v.name} · {fieldName(v, b.field)} · {label(b.day)}, {time(b)}
        </p>
        {b.status === 'pending' && <small>Время закреплено за вами до ответа площадки.</small>}
        {b.status === 'rejected' ? (
          <Link
            className="btn"
            to={
              '/venues/' +
              v.id +
              query(b.day < today() ? add(today(), 1) : b.day, b.start, b.end - b.start, b.field)
            }
          >
            Выбрать другое время
          </Link>
        ) : (
          <Row title="Оплата на площадке">{money(total(b))}</Row>
        )}
        <Link className="btn primary" to="/account/bookings">
          <Icon name="calendar" />
          Мои брони
        </Link>
        <Link className="btn" to="/">
          <Icon name="home" />
          На главную
        </Link>
      </section>
    </main>
  )
}
