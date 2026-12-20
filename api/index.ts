import { api } from '../server/api.ts'
import { blobStore } from '../server/blob.ts'

const path = process.env.VERCEL_ENV === 'production' ? 'production.json' : 'preview.json'
export default api(process.env, blobStore(path), true)
