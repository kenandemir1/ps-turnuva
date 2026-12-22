import type { AppData } from '../types'
import { parseBackup } from '../store/schema'

function stamp(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}`
}

/**
 * iPad'de Paylaş menüsünü açar (Dosyalar / iCloud'a kaydet).
 * PC'de (fare) ya da desteklenmiyorsa normal indirme yapar.
 */
export async function exportBackup(data: AppData): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const name = `ps-turnuva-yedek_${stamp()}.json`
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const file = new File([blob], name, { type: 'application/json' })

  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'PS Turnuva yedeği' })
      return 'shared'
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
      // paylaşım başarısızsa indirmeye düş
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  return 'downloaded'
}

export async function readBackupFile(file: File): Promise<AppData> {
  return parseBackup(await file.text())
}
