import { clear, createStore, del, delMany, entries, get, keys, set } from 'idb-keyval'
import type { AppData } from '../types'
import { withTimeout } from '../lib/timeout'
import { parseBackup } from './schema'

/**
 * Otomatik yedekler. Ana kayıttan ayrı bir IndexedDB veritabanında durur;
 * ana kayıt bozulsa ya da yazılamasa bile buradan dönülebilir.
 */
export const SNAPSHOT_DB = 'ps-turnuva-yedek'
export const SNAPSHOT_LIMIT = 200
const TIMEOUT_MS = 8000

export interface Snapshot {
  /** Sıralanabilir anahtar: alınma zamanı (ms) */
  id: number
  json: string
}

let store = createStore(SNAPSHOT_DB, 'snapshots')

/** Safari bağlantıyı düşürmüş olabilir: bir kez yeni bağlantıyla tekrar dene. */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await withTimeout(fn(), TIMEOUT_MS)
  } catch {
    store = createStore(SNAPSHOT_DB, 'snapshots')
    return withTimeout(fn(), TIMEOUT_MS)
  }
}

const sortedIds = async () => ((await keys(store)) as number[]).sort((a, b) => a - b)

export type SnapshotResult = 'written' | 'unchanged' | 'empty'

async function write(data: AppData): Promise<SnapshotResult> {
  const json = JSON.stringify(data)
  const ids = await sortedIds()
  const newest = ids.at(-1)
  if (newest !== undefined && (await get<string>(newest, store)) === json) return 'unchanged'

  // Saat geri alınsa bile yeni yedek hep en sonda kalsın
  const id = Math.max(Date.now(), (newest ?? 0) + 1)
  await set(id, json, store)
  if ((await get<string>(id, store)) !== json) throw new Error('Yedek geri okunamadı')
  // Eskiler ancak yenisi doğrulandıktan sonra silinir
  const extra = ids.length + 1 - SNAPSHOT_LIMIT
  if (extra > 0) await delMany(ids.slice(0, extra), store)
  return 'written'
}

let queue: Promise<unknown> = Promise.resolve()

/** Yedek alır ve geri okuyup doğrular. Son yedekle aynıysa yenisini yazmaz. */
export function takeSnapshot(data: AppData): Promise<SnapshotResult> {
  // Hiç dokunulmamış varsayılan veri yedeklenmez
  if (!data.savedAt) return Promise.resolve('empty')
  const run = queue.then(() => withRetry(() => write(data)))
  queue = run.catch(() => {})
  return run
}

export const deleteSnapshot = (id: number) => withRetry(() => del(id, store))

/** Tüm otomatik yedekleri siler. Süren yedekleme bittikten sonra çalışır. */
export function clearSnapshots(): Promise<void> {
  const run = queue.then(() => withRetry(() => clear(store)))
  queue = run.catch(() => {})
  return run
}

/** En yeniden eskiye */
export async function listSnapshots(): Promise<Snapshot[]> {
  const all = await withRetry(() => entries<number, string>(store))
  return all.map(([id, json]) => ({ id, json })).sort((a, b) => b.id - a.id)
}

/** Okunabilen en yeni yedek; bozuk olanlar atlanır. */
export async function latestSnapshot(): Promise<AppData | null> {
  const ids = await withRetry(sortedIds)
  for (const id of ids.reverse()) {
    try {
      return parseBackup((await withRetry(() => get<string>(id, store))) ?? '')
    } catch {
      /* bozuk yedek: bir öncekine bak */
    }
  }
  return null
}
