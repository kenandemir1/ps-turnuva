import { create } from 'zustand'
import { takeSnapshot } from './snapshots'
import { useStore } from './useStore'

export const BACKUP_INTERVAL_MS = 10_000

interface BackupStatus {
  /** Yedeğin güncel olduğunun son doğrulandığı an */
  okAt: number | null
  error: string | null
}

export const useBackupStatus = create<BackupStatus>(() => ({ okAt: null, error: null }))

export async function backupNow(): Promise<void> {
  const { hydrated, data } = useStore.getState()
  if (!hydrated) return
  try {
    if ((await takeSnapshot(data)) !== 'empty') useBackupStatus.setState({ okAt: Date.now(), error: null })
  } catch (e) {
    console.error('Otomatik yedek hatası', e)
    useBackupStatus.setState({ error: (e as Error)?.message || 'Bilinmeyen hata' })
  }
}

/** 10 saniyede bir, ayrıca uygulama arka plana geçerken ve geri gelince yedek alır. */
export function startAutoBackup(): () => void {
  const tick = () => void backupNow()
  const timer = setInterval(tick, BACKUP_INTERVAL_MS)
  document.addEventListener('visibilitychange', tick)
  window.addEventListener('pagehide', tick)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', tick)
    window.removeEventListener('pagehide', tick)
  }
}
