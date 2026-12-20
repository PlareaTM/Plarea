import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import type { State } from '../src/model.ts'
import { seed } from './seed.ts'

export type Snapshot = {
  state: State
  sessions: Record<string, { role: 'admin' | 'player'; expires: number }>
  version: string
}
export type Store = {
  read(forUpdate: boolean): Promise<Snapshot>
  write(snapshot: Snapshot): Promise<void>
}
export class Conflict extends Error {}

export function localStore(memory: boolean): Store {
  const path = '.plarea/data.json'
  let current: Snapshot = {
    state: !memory && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : seed(),
    sessions: {},
    version: crypto.randomUUID(),
  }
  return {
    async read() {
      return { ...current, sessions: { ...current.sessions } }
    },
    async write(next) {
      if (current.version !== next.version) throw new Conflict()
      if (!memory && next.state !== current.state) {
        mkdirSync('.plarea', { recursive: true })
        writeFileSync(path + '.tmp', JSON.stringify(next.state), { mode: 0o600 })
        renameSync(path + '.tmp', path)
      }
      current = { ...next, version: crypto.randomUUID() }
    },
  }
}
