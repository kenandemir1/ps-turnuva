import { delMany, get, set } from 'idb-keyval'
import type { AppData } from '../types'
import { withTimeout } from '../lib/timeout'
import { isUsable, migrate } from './schema'
import { latestSnapshot } from './snapshots'

/**
 * Çift kayıt: IndexedDB (birincil) + localStorage (ayna).
 * Açılışta bu ikisi ve son otomatik yedekten, sağlam olup savedAt'i en yeni olan alınır.
 */
const KEY_STATE = 'ps-turnuva:state'
const KEY_HISTORY = 'ps-turnuva:history'
export const HISTORY_LIMIT = 50
const IDB_TIMEOUT_MS = 8000

export interface Persisted {
  data: AppData | null
  history: AppData[]
}

function readLocal<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeLocal(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false // kota dolu / özel mod
  }
}

/** localStorage kotası küçük: asıl veri önceliklidir, sığmazsa geçmişin eskileri atılır. */
function writeMirror(data: AppData, history: AppData[]) {
  if (!writeLocal(KEY_STATE, data)) {
    try {
      localStorage.removeItem(KEY_HISTORY)
    } catch {
      return
    }
    if (!writeLocal(KEY_STATE, data)) return
  }
  for (let n = history.length; ; n = Math.floor(n / 2)) {
    if (writeLocal(KEY_HISTORY, n ? history.slice(-n) : []) || n === 0) return
  }
}

export async function loadPersisted(): Promise<Persisted> {
  let idbData: AppData | null = null
  let idbHistory: AppData[] | null = null
  try {
    idbData = (await withTimeout(get<AppData>(KEY_STATE), IDB_TIMEOUT_MS)) ?? null
    idbHistory = (await withTimeout(get<AppData[]>(KEY_HISTORY), IDB_TIMEOUT_MS)) ?? null
  } catch {
    /* IndexedDB erişilemezse localStorage'a düş */
  }
  const lsData = readLocal<AppData>(KEY_STATE)
  const lsHistory = readLocal<AppData[]>(KEY_HISTORY)

  const snapshot = await latestSnapshot().catch(() => null)

  // Eşitlikte sıra önemli: IndexedDB, localStorage, otomatik yedek
  const best = [
    { data: idbData, history: idbHistory },
    { data: lsData, history: lsHistory },
    { data: snapshot, history: idbHistory ?? lsHistory },
  ]
    .filter((c) => isUsable(c.data))
    .reduce<{ data: AppData | null; history: AppData[] | null } | null>(
      (a, b) => (a && a.data!.savedAt >= b.data!.savedAt ? a : b),
      null,
    )
  if (!best?.data) return { data: null, history: [] }
  const history = Array.isArray(best.history) ? best.history : []
  return { data: migrate(best.data), history: history.filter(isUsable).map(migrate) }
}

let queue: Promise<void> = Promise.resolve()

/** Yazmalar sıraya alınır; eski bir yazma yenisinin üstüne yazamaz. */
export function savePersisted(data: AppData, history: AppData[]): Promise<void> {
  writeMirror(data, history)
  queue = queue
    .then(async () => {
      await withTimeout(set(KEY_STATE, data), IDB_TIMEOUT_MS)
      await withTimeout(set(KEY_HISTORY, history), IDB_TIMEOUT_MS)
    })
    .catch((e) => console.error('IndexedDB yazma hatası', e))
  return queue
}

/** Ana kaydı ve geçmişi siler. Bekleyen yazmalar bittikten sonra çalışır. */
export function clearPersisted(): Promise<void> {
  const run = queue.then(async () => {
    localStorage.removeItem(KEY_STATE)
    localStorage.removeItem(KEY_HISTORY)
    await withTimeout(delMany([KEY_STATE, KEY_HISTORY]), IDB_TIMEOUT_MS)
  })
  queue = run.catch(() => {})
  return run
}

/** Tarayıcıdan verinin silinmemesini iste. */
export async function requestPersistentStorage(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return null
  }
}
