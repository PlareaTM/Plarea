import { add, today, venues, monday, type Booking, type State } from '../src/model.ts'
export function seed(): State {
  const d = today(),
    week = monday(d)
  const rows: [number, string, number, number, Booking['status']?, boolean?][] = [
    [0, 'Никита', 14, 15, undefined, true],
    [0, 'ФК «Вектор»', 17, 19],
    [0, 'Александр', 20, 21.5, undefined, true],
    [1, 'Академия', 15, 16.5],
    [1, 'Дмитрий', 18, 19, undefined, true],
    [1, 'ФК «Импульс»', 20, 22],
    [2, 'Уборка', 13, 14, 'blocked'],
    [2, 'Вектор', 17, 18],
    [2, 'Илья', 18, 20, undefined, true],
    [2, 'Starlight FC', 20, 21],
    [3, 'Юниоры', 14, 15.5],
    [3, 'Максим', 17, 18, undefined, true],
    [3, 'Алексей', 19, 20.5, 'pending', true],
    [4, 'ФК «Север»', 16, 18],
    [4, 'Денис', 18.5, 20, undefined, true],
    [4, 'Антон', 21, 22],
    [5, 'Школа № 5', 13, 15],
    [5, 'Михаил', 17, 18, undefined, true],
    [5, 'Лига 5 × 5', 19, 21],
    [6, 'Егор', 14.5, 16, undefined, true],
    [6, 'ФК «Темп»', 18, 20],
  ]
  const bookings: Booking[] = rows.map(([offset, name, start, end, status, site]) => ({
    id: crypto.randomUUID(),
    venue: 0,
    field: 1,
    day: add(week, offset),
    name,
    start,
    end,
    rate: 75,
    status: status || 'confirmed',
    source: site ? 'site' : 'manual',
  }))
  for (const b of bookings) {
    if (b.status === 'pending' && b.day <= d) b.day = add(b.day, 7)
    if (b.day === add(d, 1) && b.start < 20 && b.end > 18) b.day = add(b.day, 7)
  }
  for (const [venue, offset] of [
    [0, 2],
    [1, -6],
    [2, -7],
  ])
    bookings.push({
      id: crypto.randomUUID(),
      venue,
      field: 1,
      day: add(d, offset),
      name: 'Алексей',
      start: 10,
      end: 11,
      rate: venues[venue].rate,
      status: 'confirmed',
      source: 'site',
      mine: true,
    })
  return {
    venues,
    bookings,
    favorites: [3, 0],
    games: [
      {
        id: 'team',
        title: 'Собираем 2 игрока на 5×5',
        day: add(d, 1),
        start: 19,
        venue: venues[0].name,
        count: 3,
        limit: 5,
      },
      {
        id: 'friendly',
        title: 'Дружеская игра 8×8',
        day: add(d, 3),
        start: 17,
        venue: venues[2].name,
        count: 10,
        limit: 16,
      },
      {
        id: 'weekly',
        title: 'Регулярная игра 5×5',
        day: add(d, 4),
        start: 20,
        venue: 'Футбольный город',
        count: 4,
        limit: 10,
      },
    ].map((g) => ({ ...g, price: 15, sport: 'Футбол' })),
  }
}
