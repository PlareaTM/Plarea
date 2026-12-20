import { BlobPreconditionFailedError, get, put } from '@vercel/blob'
import { Conflict, type Store } from './store.ts'
import { seed } from './seed.ts'

export function blobStore(path: string): Store {
  const read = () => get(path, { access: 'private', useCache: false })
  return {
    async read() {
      let file = await read()
      if (!file) {
        const initial = { state: seed(), sessions: {} }
        try {
          const created = await put(path, JSON.stringify(initial), {
            access: 'private',
            allowOverwrite: false,
          })
          return { ...initial, version: created.etag }
        } catch (error) {
          // A second instance may have created the file during the first read.
          file = await read()
          if (!file) throw error
        }
      }
      if (file.statusCode !== 200) throw Error('Cannot read snapshot')
      const { state, sessions } = await new Response(file.stream).json()
      return { state, sessions, version: file.blob.etag }
    },
    async write({ state, sessions, version }) {
      if (!version) throw Error('Missing snapshot version')
      try {
        await put(path, JSON.stringify({ state, sessions }), {
          access: 'private',
          allowOverwrite: true,
          ifMatch: version,
        })
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) throw new Conflict()
        throw error
      }
    },
  }
}
