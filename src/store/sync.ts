import { SCHEMA_VERSION, type AppData } from '../types'

/**
 * PC'de uygulama birden çok sekmede/pencerede açılabilir. Her kayıt diğerlerine
 * duyurulur; yoksa eski kalan sekme ilk değişikliğinde yenisinin üstüne yazardı.
 */
interface SyncMessage {
  data: AppData
  history: AppData[]
  /** Veri silindi: savedAt'e bakmadan uygula */
  force: boolean
}

let channel: BroadcastChannel | null = null

export function publish(data: AppData, history: AppData[], force = false) {
  channel?.postMessage({ data, history, force } satisfies SyncMessage)
}

export function startSync(onState: (data: AppData, history: AppData[], force: boolean) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {}
  const ch = new BroadcastChannel('ps-turnuva')
  channel = ch
  ch.onmessage = (e: MessageEvent<SyncMessage>) => {
    // Güncellenmemiş sekme farklı şemada olabilir
    if (e.data?.data?.version === SCHEMA_VERSION) onState(e.data.data, e.data.history, e.data.force)
  }
  return () => {
    ch.close()
    if (channel === ch) channel = null
  }
}
