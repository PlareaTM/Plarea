import { BlobNotFoundError, BlobPreconditionFailedError, get, head, put } from '@vercel/blob'
import { Conflict, type Store } from './store.ts'
import { seed } from './seed.ts'

export function blobStore(path: string): Store {
  const read = () => get(path, { access: 'private', useCache: false })
  return {
    async read(forUpdate) {
      // Read the storage ETag before the content. The HTTP response may have
      // a different ETag for a compressed representation of the same JSON.
      const version = forUpdate
        ? await head(path).then(meta => meta.etag).catch(error => {
            if (!(error instanceof BlobNotFoundError)) throw error
          })
        : undefined
      if (!forUpdate || version) {
        const file = await read()
        if (file?.statusCode === 200) {
          const { state, sessions } = await new Response(file.stream).json()
          return { state, sessions, version: version || file.blob.etag }
        }
      }
      const initial = { state: seed(), sessions: {} }
      try {
        const created = await put(path, JSON.stringify(initial), {
          access: 'private',
          allowOverwrite: false,
        })
        return { ...initial, version: created.etag }
      } catch (error) {
        // A second instance may have created the file during the first read.
        const metadata = await head(path)
        const latest = await read()
        if (latest?.statusCode !== 200 || !metadata.etag) throw error
        const { state, sessions } = await new Response(latest.stream).json()
        return { state, sessions, version: metadata.etag }
      }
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
