import { createContext, useContext, useState, useRef, useEffect, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, X } from 'lucide-react'
import { label, relative, type View, type Booking } from './model'
export type Action = (body: Record<string, unknown>) => Promise<{ id: string; count: number }>
export const Context = createContext<{ data: View; act: Action; notify: (message: string) => void }>(
  null!,
)
export const useApp = () => useContext(Context)
type LoginIntent = { action: 'favorite'; venue: number; saved: true } | { action: 'join'; id: string }
export function usePlayer() {
  const { data } = useApp(),
    nav = useNavigate(),
    loc = useLocation()
  return (fn: () => void, intent?: LoginIntent) =>
    data.player
      ? fn()
      : nav('/login?next=' + encodeURIComponent(loc.pathname + loc.search), { state: intent })
}
const crops = [
  [1264, 98, 264, 136],
  [278, 482, 146, 69],
  [510, 480, 143, 70],
  [724, 480, 148, 71],
  [462, 50, 482, 217],
  [1290, 696, 222, 308],
  [1290, 728, 222, 276],
  [869, 22, 29, 29],
  [636, 50, 172, 217],
]
export function Photo({ id, className = '' }: { id: number; className?: string }) {
  const [x, y, w, h] = crops[id]
  return (
    <div
      aria-hidden
      className={'photo ' + className}
      style={{
        backgroundSize: 153600 / w + '% ' + 102400 / h + '%',
        backgroundPosition: (100 * x) / (1536 - w) + '% ' + (100 * y) / (1024 - h) + '%',
      }}
    />
  )
}
export function Brand() {
  return (
    <Link to="/" className="brand">
      <img src="/mark.svg" width="44" height="44" alt="" />
      Plarea
    </Link>
  )
}
export function Header() {
  const { data } = useApp(),
    [menu, setMenu] = useState(false),
    loc = useLocation()
  useEffect(() => setMenu(false), [loc])
  return (
    <header>
      <div className="wrap">
        <Brand />
        <nav className={menu ? 'open' : ''}>
          <NavLink className={loc.pathname === '/' ? 'active' : undefined} to="/venues">
            Площадки
          </NavLink>
          <NavLink to="/games">Найти игру</NavLink>
          <NavLink to="/account/bookings">Мои брони</NavLink>
          <NavLink to="/account/favorites">Избранное</NavLink>
          <Link to="/admin">Для площадок</Link>
        </nav>
        {data.player ? (
          <Link to="/account/profile" className="user">
            Алексей
            <Photo id={7} />
          </Link>
        ) : (
          <Link to={'/login?next=' + encodeURIComponent(loc.pathname + loc.search)} className="user">
            <Icon name="user" />
            Войти
          </Link>
        )}
        <button aria-label="Меню" className="menu icon" onClick={() => setMenu(!menu)}>
          {menu ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}
export function Login({ admin = false }: { admin?: boolean }) {
  const { act, notify } = useApp(),
    nav = useNavigate(),
    loc = useLocation()
  const [code, setCode] = useState(false),
    [error, setError] = useState(''),
    [phone, setPhone] = useState(''),
    [busy, setBusy] = useState(false)
  const loginPage = /^\/login\/*$/i.test(loc.pathname)
  const next = loginPage ? new URLSearchParams(loc.search).get('next') : null
  const intent: LoginIntent | undefined = loc.state
  return (
    <div className="login">
      <aside>
        <Photo id={8} />
        <Brand />
        <section>
          <h1>{admin ? 'Кабинет площадки' : 'Plarea'}</h1>
          <h3>
            {admin
              ? 'Расписание, заявки и брони в одном месте'
              : 'Маркетплейс спортивных площадок в Беларуси'}
          </h3>
        </section>
      </aside>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          setError('')
          if (!admin && !code) {
            setCode(true)
            return
          }
          setBusy(true)
          try {
            await act({
              action: 'login',
              ...Object.fromEntries(new FormData(e.currentTarget)),
              role: admin ? 'admin' : 'player',
              phone: phone.replace(/\D/g, ''),
            })
            if (!admin) {
              if (intent?.action === 'favorite' || intent?.action === 'join') {
                try {
                  await act(intent)
                  notify(intent.action === 'favorite' ? 'Площадка в избранном' : 'Вы в команде!')
                } catch (error) {
                  notify((error as Error).message)
                }
              }
              nav(
                next && /^\/(?![\/\\])/.test(next) && !/^\/login/i.test(next)
                  ? next
                  : loginPage
                    ? '/'
                    : loc.pathname + loc.search,
                { replace: true },
              )
            }
          } catch (err) {
            setError((err as Error).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        <h2>Вход в Plarea</h2>
        <p>
          {admin
            ? 'Для владельцев и администраторов площадок'
            : code
              ? 'Введи тестовый код. СМС не отправляется.'
              : 'Введи номер телефона для входа'}
        </p>
        {admin ? (
          <>
            <label>
              Логин
              <input name="login" autoComplete="username" placeholder="Введите логин" required />
            </label>
            <label>
              Пароль
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Введите пароль"
                required
              />
            </label>
          </>
        ) : (
          <>
            <label>
              Номер телефона
              <input
                type="tel"
                placeholder="+375 XX XXX-XX-XX"
                autoComplete="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value)
                  setCode(false)
                  setError('')
                }}
                required
              />
            </label>
            {code && (
              <label>
                Код
                <input
                  name="code"
                  placeholder="6 цифр"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  autoFocus
                  maxLength={6}
                  required
                />
              </label>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          <Icon name="right" />
          {admin || code ? 'Войти' : 'Получить код'}
        </button>
        <Link className="mobile-back" to="/">
          На главную
        </Link>
      </form>
    </div>
  )
}
export function Logout({ admin = false }: { admin?: boolean }) {
  const { act, notify } = useApp(),
    nav = useNavigate()
  return (
    <button
      aria-label="Выйти"
      title="Выйти"
      className="icon"
      onClick={async () => {
        try {
          await act({ action: 'logout', role: admin ? 'admin' : 'player' })
          nav(admin ? '/admin' : '/', { replace: true })
        } catch (error) {
          notify((error as Error).message)
        }
      }}
    >
      <LogOut />
      {!admin && 'Выйти'}
    </button>
  )
}
export function Choose({
  name,
  value,
  onChange,
  options,
  icon,
}: {
  name: string
  value: string
  onChange: (v: string) => void
  options: string[]
  icon?: ReactNode
}) {
  return (
    <label className="choice">
      {icon}
      <select aria-label={name} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <Icon name="down" />
    </label>
  )
}
export function Day({
  value,
  onChange,
  min,
  short = false,
}: {
  value: string
  onChange: (d: string) => void
  min?: string
  short?: boolean
}) {
  return (
    <label className="choice day">
      <Icon name="calendar" />
      {short ? relative(value) : label(value, true)}
      <input
        type="date"
        aria-label="Дата"
        value={value}
        min={min}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker()
          } catch {}
        }}
        onChange={(e) => {
          if (e.target.value && e.target.validity.valid) onChange(e.target.value)
        }}
      />
      <Icon name="down" />
    </label>
  )
}
export function Status({ b }: { b: Booking }) {
  return (
    <span className={'badge ' + b.status}>
      {
        { pending: 'Ждёт ответа', confirmed: 'Подтверждено', rejected: 'Отклонено', blocked: 'Закрыто' }[
          b.status
        ]
      }
    </span>
  )
}
export function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="row">
      <span>{title}</span>
      <strong>{children}</strong>
    </div>
  )
}
export function Modal({
  close,
  children,
  drawer = false,
}: {
  close: () => void
  children: ReactNode
  drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      className={drawer ? 'drawer' : ''}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>{children}</section>
    </dialog>
  )
}
export function Icon({ name }: { name: string }) {
  return <i aria-hidden className="glyph" style={{ maskImage: 'url(/' + name + '.svg)' }} />
}
