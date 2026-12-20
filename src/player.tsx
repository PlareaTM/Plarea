import { useState } from 'react'
import { Link, NavLink, useParams, useNavigate } from 'react-router-dom'
import { useApp, usePlayer, Photo, Choose, Row, Status, Icon, Logout, Modal } from './ui'
import { label, relative, clock, time, total, money, add, today, past, range, type Game } from './model'
import { Card, Missing } from './market'
export function Account() {
  const { data } = useApp(),
    { tab } = useParams(),
    history = tab === 'history'
  const list = data.bookings
    .filter((b) => b.mine && past(b.day, b.end) === history)
    .sort((a, b) => (a.day.localeCompare(b.day) || a.start - b.start) * (history ? -1 : 1))
  if (!['bookings', 'profile', 'favorites', 'history'].includes(tab || '')) return <Missing />
  return (
    <main className="wrap">
      <h2>Личный кабинет</h2>
      <div className="tabs account">
        {Object.entries({
          bookings: 'Мои брони',
          history: 'История',
          favorites: 'Избранное',
          profile: 'Профиль',
        }).map(([k, t]) => (
          <NavLink key={k} to={'/account/' + k}>
            {t}
          </NavLink>
        ))}
      </div>
      {tab === 'profile' ? (
        <div className="split">
          <div className="panel details">
            <div className="line">
              <div className="user">
                <Photo id={7} />
                Алексей
              </div>
              <Logout />
            </div>
            <Row title="Город">Минск</Row>
            <Row title="Спорт">Футбол</Row>
            <Row title="Уровень">Любитель</Row>
            <Row title="Формат">5×5</Row>
          </div>
          <Link className="btn primary" to="/games">
            <Icon name="ball" />
            Найти игру
          </Link>
        </div>
      ) : tab === 'favorites' ? (
        <>
          <div className="cards">
            {data.favorites.map((i) => (
              <Card v={data.venues[i]} key={i} />
            ))}
          </div>
          {!data.favorites.length && <p>Здесь появятся площадки, которые ты отметишь сердечком.</p>}
          <Link className="btn primary new" to="/venues">
            Все площадки
          </Link>
        </>
      ) : (
        <>
          {!list.length && <p>Бронирований пока нет</p>}
          {list.map((b) => (
            <article key={b.id} className="panel booking">
              <Photo id={b.venue} />
              <div>
                {history && b.status === 'confirmed' ? (
                  <span className="badge">Завершено</span>
                ) : (
                  <Status b={b} />
                )}
                <h2>{data.venues[b.venue].name}</h2>
                <p>
                  {label(b.day)} · {time(b)} · {money(total(b))}
                </p>
              </div>
              <Link to={history ? '/venues/' + b.venue : '/booking/' + b.id} className="btn primary">
                <Icon name="calendar" />
                {history ? 'Повторить' : 'Открыть бронь'}
              </Link>
            </article>
          ))}
          <Link className="btn new" to="/venues">
            <Icon name="search" />
            Найти площадку
          </Link>
        </>
      )}
    </main>
  )
}
export function Games() {
  const { data } = useApp(),
    [sport, setSport] = useState('Все виды спорта'),
    [order, setOrder] = useState('Ближайшее время')
  const list = data.games
    .filter(
      (g) =>
        (sport === 'Все виды спорта' || g.sport === sport) &&
        (order !== 'Мои игры' || g.joined) &&
        !past(g.day, g.start),
    )
    .sort((a, b) =>
      order === 'Больше мест'
        ? b.limit - b.count - a.limit + a.count
        : a.day.localeCompare(b.day) || a.start - b.start,
    )
  return (
    <main className="wrap games">
      <Photo id={5} />
      <h2>Найти игру</h2>
      <div className="filters">
        <Choose
          name="Спорт"
          value={sport}
          onChange={setSport}
          options={['Все виды спорта', ...data.venues.map((v) => v.sport)]}
        />
        <Choose name="Город" value="Минск" options={['Минск']} onChange={() => {}} />
        <Choose
          name="Сортировка"
          value={order}
          options={['Ближайшее время', 'Больше мест', 'Мои игры']}
          onChange={setOrder}
        />
      </div>
      {!list.length && <p>Подходящих игр пока нет</p>}
      {list.map((g) => (
        <Link className="game" key={g.id} to={'/games/' + g.id}>
          <Icon name="ball" />
          <section>
            <h3>{g.title}</h3>
            <p>
              {relative(g.day)}, {clock(g.start)} · {g.venue}
            </p>
          </section>
          <span className="badge">
            {g.joined ? '✓ ' : ''}
            {g.count} / {g.limit}
          </span>
          <Icon name="right" />
        </Link>
      ))}
      <Link className="btn primary new" to="/games/new">
        <Icon name="plus" />
        Создать игру
      </Link>
    </main>
  )
}
export function GamePage() {
  const { data, act, notify } = useApp(),
    guard = usePlayer(),
    nav = useNavigate(),
    { id } = useParams(),
    create = id === 'new',
    g = data.games.find((g) => g.id === id)
  const [done, setDone] = useState(''),
    [venue, setVenue] = useState(0),
    [busy, setBusy] = useState(false)
  if (!create && !g) return <Missing />
  const v = data.venues[venue]
  return (
    <main className="wrap">
      <h2>{g?.title || 'Создать игру'}</h2>
      <div className="split gamepage">
        <Photo id={6} />
        <form
          className="panel details"
          onSubmit={(e) => {
            e.preventDefault()
            const p = new FormData(e.currentTarget)
            guard(
              async () => {
                setBusy(true)
                try {
                  await act(
                    create
                      ? {
                          action: 'game',
                          venue,
                          day: p.get('day'),
                          start: Number(p.get('start')),
                          price: Number(p.get('price')),
                          limit: Number(p.get('limit')),
                        }
                      : { action: 'join', id },
                  )
                  setDone(create ? 'Игра опубликована' : 'Вы в команде!')
                } catch (err) {
                  notify((err as Error).message)
                } finally {
                  setBusy(false)
                }
              },
              g ? { action: 'join', id: g.id } : undefined,
            )
          }}
        >
          <h3>{g ? 'Об игре' : 'Параметры игры'}</h3>
          {g ? (
            <GameInfo g={g} />
          ) : (
            <>
              <Row title="Спорт">
                <Choose
                  name="Спорт"
                  value={v.sport}
                  options={data.venues.map((v) => v.sport)}
                  onChange={(s) => setVenue(data.venues.findIndex((v) => v.sport === s))}
                />
              </Row>
              <Row title="Площадка">
                <Choose
                  name="Площадка"
                  value={v.name}
                  options={data.venues.map((v) => v.name)}
                  onChange={(s) => setVenue(data.venues.findIndex((v) => v.name === s))}
                />
              </Row>
              <Row title="Дата и время">
                <div className="pair">
                  <input
                    aria-label="Дата игры"
                    min={today()}
                    name="day"
                    type="date"
                    defaultValue={add(today(), 1)}
                    required
                  />
                  <select name="start" aria-label="Начало" defaultValue={19}>
                    {range(v.open, v.close, v.step / 60).map((h) => (
                      <option value={h} key={h}>
                        {clock(h)}
                      </option>
                    ))}
                  </select>
                </div>
              </Row>
              <Row title="Игроки">
                <input
                  aria-label="Игроки"
                  type="number"
                  min={2}
                  max={100}
                  name="limit"
                  required
                  defaultValue="5"
                />
              </Row>
              <Row title="Взнос, BYN">
                <input
                  aria-label="Взнос"
                  type="number"
                  step=".01"
                  min={0}
                  required
                  name="price"
                  defaultValue="15"
                />
              </Row>
            </>
          )}
          <div className="actions">
            <Link to="/games" className="btn">
              К списку
            </Link>
            <button
              className="primary"
              disabled={busy || g?.joined || (!!g && (past(g.day, g.start) || g.count >= g.limit))}
            >
              {create
                ? 'Опубликовать'
                : g && past(g.day, g.start)
                  ? 'Игра уже началась'
                  : g?.joined
                    ? 'Вы в команде'
                    : g && g.count >= g.limit
                      ? 'Нет мест'
                      : 'Присоединиться'}
            </button>
          </div>
        </form>
      </div>
      {done && (
        <Modal close={() => nav('/games')}>
          <h2>{done}</h2>
          <p>{g?.title || v.sport + ' · ' + v.name}</p>
          <Link className="btn primary" to="/games">
            Вернуться к играм
          </Link>
        </Modal>
      )}
    </main>
  )
}
function GameInfo({ g }: { g: Game }) {
  return (
    <>
      <Row title="Спорт">{g.sport}</Row>
      <Row title="Площадка">{g.venue}</Row>
      <Row title="Дата и время">
        {label(g.day)}, {clock(g.start)}
      </Row>
      <Row title="Игроки">
        {g.count} из {g.limit}
      </Row>
      <Row title="Взнос">{money(g.price)}</Row>
    </>
  )
}
