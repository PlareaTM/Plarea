import { regressions } from './regressions.mjs'
import { chromium } from 'playwright'
import { createServer, loadEnv } from 'vite'
import assert from 'node:assert/strict'
const env = loadEnv('test', process.cwd(), 'DEMO_')
const server = await createServer({
  mode: 'test',
  server: { host: '127.0.0.1', port: 5190, hmr: false },
})
let browser
try {
  await server.listen()
  const baseURL = server.resolvedUrls.local[0]
  browser = await chromium.launch({ channel: 'chrome' })
  const c = await browser.newContext({ baseURL, viewport: { width: 1440, height: 1024 } })
  const p = await c.newPage(),
    a = await c.newPage(),
    errors = []
  for (const page of [a, p]) {
    page.setDefaultTimeout(7500)
    page.on('pageerror', (e) => errors.push(e.message))
  }
  const click = (page, text) => page.getByText(text, { exact: true }).first().click()
  const visible = (page, text) => page.getByText(text, { exact: true }).first().waitFor()
  const shot = async (page, name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png', fullPage: true })
  }
  await p.goto('/')
  await visible(p, 'Найти')
  await p.evaluate(() => document.fonts.ready)
  await shot(p, 'home')
  await click(p, 'Найти')
  await click(p, 'Выбрать время')
  await click(p, 'Забронировать')
  await p.getByLabel('Номер телефона').fill('+' + env.DEMO_PHONE)
  await click(p, 'Получить код')
  await p.getByLabel('Код').fill('000000')
  await click(p, 'Войти')
  await visible(p, 'Неверный номер или код')
  await p.getByLabel('Код').fill(env.DEMO_CODE)
  await click(p, 'Войти')
  await click(p, 'Подтвердить за 150 BYN')
  await visible(p, 'Заявка отправлена')
  await shot(p, 'request')
  await a.goto('/admin')
  await visible(a, 'Вход в Plarea')
  await shot(a, 'login')
  await a.getByLabel('Логин').fill(env.DEMO_ADMIN)
  await a.getByLabel('Пароль').fill('invalid')
  await click(a, 'Войти')
  await visible(a, 'Неверный логин или пароль')
  await a.getByLabel('Пароль').fill(env.DEMO_PASSWORD)
  await click(a, 'Войти')
  await visible(a, 'Календарь бронирований')
  await shot(a, 'admin')
  async function decide(name, answer, expected) {
    await a.locator('.queue').click()
    await a.locator('.request').filter({ hasText: name }).first().click()
    await visible(a, 'Новая заявка')
    await shot(a, answer.startsWith('Под') ? 'review' : 'reject')
    await click(a, answer)
    await visible(p, expected)
  }
  await decide('18:00 – 20:00', 'Подтвердить бронь', 'Площадка ваша!')
  await shot(p, 'confirmed')
  await click(p, 'Мои брони')
  await visible(p, 'Личный кабинет')
  await p.goto('/venues/1')
  await click(p, 'Забронировать')
  await click(p, 'Подтвердить за 40 BYN')
  await visible(p, 'Заявка отправлена')
  await a.reload()
  await decide('Tennis Club', 'Отклонить заявку', 'Заявка отклонена')
  await click(p, 'Выбрать другое время')
  assert.equal(await p.getByRole('button', { name: '18:00' }).isEnabled(), true)
  console.log('Вход, поиск, подтверждение и отказ в двух вкладках — ОК')
  await a.getByRole('button', { name: 'Создать бронь' }).click()
  await a.getByLabel('Имя или команда').fill('Тестовый клуб')
  await a.getByLabel('Повтор').selectOption('1')
  await click(a, 'Сохранить серию')
  await a.getByText('Серия создана · 4').waitFor()
  await click(a, 'Создать бронь')
  await click(a, 'Закрыть время')
  await a.getByLabel('Начало', { exact: true }).selectOption('14')
  await a.getByLabel('Причина').fill('Ремонт')
  await a.locator('.editor button').click()
  await click(a, 'Ремонт')
  await click(a, 'Открыть время')
  await visible(a, 'Время открыто')
  await click(a, 'Настройки')
  await a.getByLabel('Тариф, BYN / час').fill('45')
  await click(a, 'Сохранить')
  await visible(a, 'Настройки сохранены')
  await p.reload()
  await visible(p, '45 BYN')
  console.log('Серии, закрытие, открытие времени и смена тарифа — ОК')
  await p.goto('/games')
  await click(p, 'Собираем 2 игрока на 5×5')
  await click(p, 'Присоединиться')
  await click(p, 'Вернуться к играм')
  await click(p, 'Создать игру')
  await click(p, 'Опубликовать')
  await click(p, 'Вернуться к играм')
  await visible(p, 'Футбол · Манеж «Титан»')
  await p.goto('/venues')
  await p.getByLabel('Добавить в избранное Tennis Club Минск').click()
  await p.getByLabel('Убрать из избранного Tennis Club Минск').waitFor()
  await click(p, 'Избранное')
  await visible(p, 'Tennis Club Минск')
  console.log('Игры и избранное — ОК')
  const widths = [320, 375, 390, 600, 601, 768, 801, 1024, 1051, 1100, 1221, 1440]
  for (const path of [
    '/',
    '/venues',
    '/venues/0',
    '/venues/0/checkout',
    '/account/bookings',
    '/games/team',
    '/venues/2',
    '/venues/3',
    '/games',
    '/games/new',
    '/account/profile',
    '/account/history',
    '/account/favorites',
    '/admin',
    '/admin/bookings',
    '/admin/stats',
    '/admin/settings',
  ]) {
    await p.goto(path)
    await p.locator('h1,h2').first().waitFor()
    await p.evaluate(() => document.fonts.ready)
    for (const width of widths) {
      await p.setViewportSize({ width, height: 844 })
      const overflow = await p.evaluate(() => {
        const issues = []
        if (document.documentElement.scrollWidth > innerWidth) issues.push('страница')
        const controls = 'button:not(.event,.cell),.choice,.score,.card h3,.btn,header nav'
        for (const el of document.querySelectorAll(controls)) {
          if (
            el.clientWidth &&
            (el.scrollWidth > el.clientWidth + 3 || el.scrollHeight > el.clientHeight + 3)
          ) {
            issues.push(el.className + ' ' + el.innerText.slice(0, 30))
          }
        }
        return issues
      })
      assert.deepEqual(overflow, [], path + ' · ' + width + 'px')
      if (width === 390 && path === '/') await shot(p, 'mobile')
    }
  }
  assert.deepEqual(errors, [])
  console.log('Проверка ширины экрана от 320 до 1440 пикселей — ОК')
  await regressions({ browser, baseURL, env, click, visible, shot })
} finally {
  await browser?.close()
  await server.close()
}
