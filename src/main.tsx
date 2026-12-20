import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import '@fontsource-variable/inter/index.css'
import './styles.css'
import { Context, Header, Login, type Action } from './ui'
import { Market, VenuePage, Result, Missing } from './market'
import { Account, Games, GamePage } from './player'
import { Admin } from './admin'
import type { View } from './model'
function App() {
  const [data, setData] = useState<View>(),
    [message, notify] = useState(''),
    loc = useLocation(),
    seq = useRef(0)
  async function refresh() {
    const i = ++seq.current
    try {
      const res = await fetch('/api')
      if (!res.ok) throw Error()
      const v = await res.json()
      if (i === seq.current) setData(v)
    } catch {
      if (i === seq.current) notify('Нет связи с сервером')
    }
  }
  useEffect(() => {
    refresh()
    const id = setInterval(() => {
      if (!document.hidden) refresh()
    }, 3500)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  useEffect(() => {
    const id = setTimeout(() => notify(''), 4200)
    return () => clearTimeout(id)
  }, [message])
  const act: Action = async (body) => {
    const res = await fetch('/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => {
      throw Error('Нет связи с сервером. Проверьте подключение и повторите попытку.')
    })
    const value = await res.json().catch(() => {
      throw Error('Сервер временно недоступен')
    })
    await refresh()
    if (!res.ok) throw Error(value.error)
    return value
  }
  if (!data) return <main className="wrap">{message || 'Загрузка…'}</main>
  const path = loc.pathname.replace(/\/+$/, '').toLowerCase()
  const isAdmin = /^\/admin(\/|$)/.test(path),
    login =
      path === '/login' ||
      (!data.player && /^\/(account|booking)\b|\/checkout$|^\/games\/new$/.test(path))
  return (
    <Context.Provider value={{ data, act, notify }}>
      {isAdmin ? (
        data.admin ? (
          <Admin />
        ) : (
          <Login admin />
        )
      ) : login ? (
        <Login />
      ) : (
        <>
          <Header />
          <Routes>
            <Route path="/" element={<Market home />} />
            <Route path="/venues" element={<Market />} />
            <Route path="/venues/:id" element={<VenuePage key={path + loc.search} />} />
            <Route
              path="/venues/:id/checkout"
              element={<VenuePage key={'checkout' + loc.search} checkout />}
            />
            <Route path="/booking/:id" element={<Result />} />
            <Route path="/account/:tab" element={<Account />} />
            <Route path="/games" element={<Games />} />
            <Route path="/games/:id" element={<GamePage key={path} />} />
            <Route path="*" element={<Missing />} />
          </Routes>
        </>
      )}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
