import { useState } from 'react'
import {
  add,
  bookingCost,
  clock,
  fieldName,
  fields,
  label,
  money,
  range,
  time,
  today,
  total,
  type Booking,
  type Venue,
} from './model'
import { useApp, Icon, Row, Status, Modal } from './ui'
export function Editor({
  v,
  field,
  initial,
  close,
  saved,
}: {
  v: Venue
  field: number
  initial: { day: string; h: number }
  close: () => void
  saved: (day: string, field: number) => void
}) {
  const { act, notify } = useApp()
  const [blocked, setBlocked] = useState(false),
    [day, setDay] = useState(initial.day),
    [start, setStart] = useState(initial.h),
    [end, setEnd] = useState(Math.min(initial.h + 1, v.close)),
    [repeat, setRepeat] = useState(false),
    [rate, setRate] = useState(v.rate),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  return (
    <Modal drawer close={close}>
      <div className="line">
        <h2>{blocked ? 'Закрыть время' : 'Создать бронь'}</h2>
        <button className="icon" aria-label="Закрыть" onClick={close}>
          <Icon name="back" />
        </button>
      </div>
      <div className="segment">
        {['Бронь', 'Закрыть время'].map((s, i) => (
          <button
            className={blocked === !!i ? 'selected' : ''}
            key={s}
            onClick={() => {
              setBlocked(!!i)
              setError('')
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <form
        className="editor"
        onSubmit={async (e) => {
          e.preventDefault()
          const p = new FormData(e.currentTarget)
          setBusy(true)
          try {
            const result = await act({
              action: 'manual',
              venue: v.id,
              field: Number(p.get('field')),
              day,
              start,
              end,
              rate,
              name: p.get('name'),
              phone: p.get('phone'),
              note: p.get('note'),
              blocked,
              until: repeat ? p.get('until') : day,
            })
            saved(day, Number(p.get('field')))
            notify(
              blocked
                ? 'Время закрыто'
                : result.count > 1
                  ? 'Серия создана · ' + result.count
                  : 'Бронь добавлена',
            )
          } catch (err) {
            setError((err as Error).message)
            setBusy(false)
          }
        }}
      >
        <label className="full">
          Площадка
          <select name="field" defaultValue={field}>
            {fields(v).map((i) => (
              <option key={i} value={i}>
                {v.name} · {fieldName(v, i)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Дата
          <input
            type="date"
            min={today()}
            value={day}
            onChange={(e) => setDay(e.target.value)}
            required
          />
        </label>
        <label>
          Время
          <div className="pair">
            <select
              aria-label="Начало"
              value={start}
              onChange={(e) => {
                const h = +e.target.value
                setStart(h)
                setEnd(Math.min(v.close, h + end - start))
              }}
            >
              {range(v.open, v.close, 0.5).map((h) => (
                <option key={h} value={h}>
                  {clock(h)}
                </option>
              ))}
            </select>
            <select aria-label="Конец" value={end} onChange={(e) => setEnd(+e.target.value)}>
              {range(start + 0.5, v.close + 0.5, 0.5).map((h) => (
                <option key={h} value={h}>
                  {clock(h)}
                </option>
              ))}
            </select>
          </div>
        </label>
        <label className={!repeat ? 'full' : ''}>
          Повтор
          <select value={Number(repeat)} onChange={(e) => setRepeat(!!Number(e.target.value))}>
            <option value={0}>Не повторять</option>
            <option value={1}>Каждую неделю</option>
          </select>
        </label>
        {repeat && day && (
          <label>
            До даты включительно
            <input
              type="date"
              name="until"
              key={day}
              defaultValue={add(day, 21)}
              min={add(day, 7)}
              max={add(day, 366)}
              required
            />
          </label>
        )}
        {blocked ? (
          <>
            <label className="full">
              Причина
              <input key="reason" name="name" required placeholder="Например, уборка" />
            </label>
            <p className="full">
              Это время будет недоступно для бронирования. Вернуть его можно в календаре.
            </p>
          </>
        ) : (
          <>
            <label>
              Имя или команда
              <input key="client" name="name" required maxLength={70} />
            </label>
            <label>
              Телефон
              <input type="tel" name="phone" placeholder="+375" />
            </label>
            <label>
              Цена за час, BYN
              <input
                type="number"
                step=".01"
                min={0}
                required
                value={rate}
                onChange={(e) => setRate(+e.target.value)}
              />
            </label>
            <label>
              Оплата
              <select>
                <option>На площадке</option>
              </select>
            </label>
            <label className="full">
              Заметка для администратора
              <input name="note" maxLength={300} />
            </label>
            <div className="full">
              <Row title={repeat ? 'За одну бронь' : 'Итого за ' + (end - start) + ' ч'}>
                {money(bookingCost(rate, end - start))}
              </Row>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="full">
            {error}
          </p>
        )}
        <button className="primary full" disabled={busy}>
          <Icon name="check" />
          {blocked ? 'Закрыть время' : repeat ? 'Сохранить серию' : 'Сохранить бронь'}
        </button>
      </form>
    </Modal>
  )
}
export function Inspect({ b, v, close }: { b: Booking; v: Venue; close: () => void }) {
  const { act, notify } = useApp(),
    [err, setErr] = useState('')
  const decide = async (accept: boolean) => {
    try {
      await act({ action: b.status === 'blocked' ? 'unblock' : 'decide', id: b.id, accept })
      close()
      notify(
        b.status === 'blocked' ? 'Время открыто' : accept ? 'Заявка подтверждена' : 'Заявка отклонена',
      )
    } catch (e) {
      setErr((e as Error).message)
    }
  }
  return (
    <Modal drawer close={close}>
      <div className="line">
        <h2>
          {b.status === 'pending'
            ? 'Новая заявка'
            : b.status === 'blocked'
              ? 'Время закрыто'
              : 'Бронирование'}
        </h2>
        <button className="icon" aria-label="Закрыть" onClick={close}>
          <Icon name="back" />
        </button>
      </div>
      <Status b={b} />
      <h3>
        {v.name} · {fieldName(v, b.field)}
      </h3>
      <p>{label(b.day, true)}</p>
      <h2>{time(b)}</h2>
      <hr />
      <Row title={b.status === 'blocked' ? 'Причина' : 'Клиент'}>{b.name}</Row>
      {b.phone && (
        <Row title="Телефон">
          {b.phone.replace(/^375(\d{2})(\d{3})(\d{2})(\d{2})$/, '+375 $1 $2-$3-$4')}
        </Row>
      )}
      {b.status !== 'blocked' && (
        <>
          <Row title="Оплата">На площадке</Row>
          <Row title="Тариф">{money(b.rate)} / час</Row>
          <Row title={'Итого за ' + (b.end - b.start) + ' ч'}>{money(total(b))}</Row>
        </>
      )}
      {b.note && <p>{b.note}</p>}
      {err && <p role="alert">{err}</p>}
      {b.status === 'pending' && (
        <>
          <section className="info">
            Время уже закрыто для других игроков.
            <small>Если отклонить заявку, эти часы снова станут свободны.</small>
          </section>
          <button className="primary" onClick={() => decide(true)}>
            Подтвердить бронь
          </button>
          <button onClick={() => decide(false)}>Отклонить заявку</button>
        </>
      )}
      {b.status === 'blocked' && (
        <button className="primary" onClick={() => decide(false)}>
          Открыть время
        </button>
      )}
    </Modal>
  )
}
export function SettingsForm({ v }: { v: Venue }) {
  const { act, notify } = useApp()
  return (
    <form
      className="panel editor settings"
      onSubmit={async (e) => {
        e.preventDefault()
        const p = new FormData(e.currentTarget)
        try {
          await act({
            action: 'settings',
            venue: v.id,
            name: p.get('name'),
            format: p.get('format'),
            open: +String(p.get('open')),
            close: +String(p.get('close')),
            rate: Number(p.get('rate')),
            step: Number(p.get('step')),
          })
          notify('Настройки сохранены')
        } catch (err) {
          notify((err as Error).message)
        }
      }}
    >
      <h3 className="full">Основная информация</h3>
      <label>
        Название
        <input name="name" defaultValue={v.name} maxLength={55} required />
      </label>
      <label>
        Город
        <input readOnly value={v.city} />
      </label>
      <label>
        Форматы игры
        <input name="format" defaultValue={v.format} maxLength={45} required />
      </label>
      <label>
        Часы работы
        <div className="pair">
          {['open', 'close'].map((k) => (
            <select
              name={k}
              key={k}
              aria-label={k === 'open' ? 'Открытие' : 'Закрытие'}
              defaultValue={k === 'open' ? v.open : v.close}
            >
              {range(0, 25).map((h) => (
                <option key={h} value={h}>
                  {clock(h)}
                </option>
              ))}
            </select>
          ))}
        </div>
      </label>
      <label>
        Тариф, BYN / час
        <input name="rate" type="number" step=".01" min=".01" defaultValue={v.rate} required />
      </label>
      <label>
        Шаг бронирования
        <select name="step" defaultValue={v.step}>
          <option value="30">30 минут</option>
          <option value="60">60 минут</option>
        </select>
      </label>
      <button className="primary">Сохранить</button>
    </form>
  )
}
