import { get, set } from 'idb-keyval'
import { APP_ID, SCHEMA_VERSION, type AppData } from '../types'

/**
 * Çift kayıt: IndexedDB (birincil) + localStorage (ayna).
 * Açılışta ikisinden savedAt'i daha yeni olan alınır.
 */
const KEY_STATE = 'ps-turnuva:state'
const KEY_HISTORY = 'ps-turnuva:history'
export const HISTORY_LIMIT = 50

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

function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* kota dolu / özel mod: IndexedDB yeter */
  }
}

export async function loadPersisted(): Promise<Persisted> {
  let idbData: AppData | null = null
  let idbHistory: AppData[] | null = null
  try {
    idbData = (await get<AppData>(KEY_STATE)) ?? null
    idbHistory = (await get<AppData[]>(KEY_HISTORY)) ?? null
  } catch {
    /* IndexedDB erişilemezse localStorage'a düş */
  }
  const lsData = readLocal<AppData>(KEY_STATE)
  const lsHistory = readLocal<AppData[]>(KEY_HISTORY)

  const pickIdb = (idbData?.savedAt ?? -1) >= (lsData?.savedAt ?? -1)
  const data = pickIdb ? idbData : lsData
  const history = (pickIdb ? idbHistory : lsHistory) ?? []
  return { data: data ? migrate(data) : null, history: history.map(migrate) }
}

let queue: Promise<void> = Promise.resolve()

/** Yazmalar sıraya alınır; eski bir yazma yenisinin üstüne yazamaz. */
export function savePersisted(data: AppData, history: AppData[]): Promise<void> {
  writeLocal(KEY_STATE, data)
  writeLocal(KEY_HISTORY, history)
  queue = queue
    .then(async () => {
      await set(KEY_STATE, data)
      await set(KEY_HISTORY, history)
    })
    .catch((e) => console.error('IndexedDB yazma hatası', e))
  return queue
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

/** İleride şema değişirse eski kayıtlar burada yükseltilir. */
export function migrate(d: AppData): AppData {
  let out = { ...d }
  // if (out.version < 2) { ...; out.version = 2 }
  out.version = SCHEMA_VERSION
  return out
}

export class BackupError extends Error {}

export function parseBackup(text: string): AppData {
  let obj: unknown
  try {
    obj = JSON.parse(text)
  } catch {
    throw new BackupError('Dosya geçerli bir JSON değil.')
  }
  const d = obj as Partial<AppData>
  if (!d || d.app !== APP_ID) throw new BackupError('Bu dosya bir PS Turnuva yedeği değil.')
  if (typeof d.version !== 'number' || d.version > SCHEMA_VERSION)
    throw new BackupError('Yedek, uygulamanın bu sürümünden daha yeni.')
  if (!Array.isArray(d.players) || !Array.isArray(d.teams) || !Array.isArray(d.archive))
    throw new BackupError('Yedek dosyası eksik ya da bozuk.')
  return migrate(d as AppData)
}
