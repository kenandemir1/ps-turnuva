import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore'
import { useUi } from '../store/ui'
import { backupNow, useBackupStatus } from '../store/autoBackup'
import { listSnapshots, type Snapshot } from '../store/snapshots'
import { parseBackup } from '../store/schema'
import { exportBackup, readBackupFile } from '../lib/backup'
import type { AppData } from '../types'
import { Modal, btnGhost } from './common'

const time = (ms: number) =>
  new Date(ms).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' })

function summary(json: string): string {
  try {
    const d = parseBackup(json)
    const rounds = d.tournament?.rounds ?? []
    if (!rounds.length) return 'Turnuva yok'
    const matches = rounds.flatMap((r) => r.matches)
    return `${rounds.length}. tur · ${matches.filter((m) => m.winner).length}/${matches.length} maç`
  } catch {
    return 'Okunamıyor'
  }
}

export function BackupPanel({ onClose }: { onClose: () => void }) {
  const { data, replaceAll } = useStore()
  const go = useUi((s) => s.go)
  const { okAt, error } = useBackupStatus()
  const [list, setList] = useState<Snapshot[] | null>(null)
  const [listError, setListError] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void backupNow()
      .then(listSnapshots)
      .then(setList, () => setListError(true))
  }, [])

  const load = (next: AppData) => {
    replaceAll(next)
    go(next.tournament ? 'fixture' : 'home', { roundIndex: Math.max(0, (next.tournament?.rounds.length ?? 1) - 1) })
    onClose()
  }

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const next = await readBackupFile(f)
      if (confirm('Mevcut veri yedektekiyle değiştirilecek. "Geri al" ile dönebilirsin. Devam?')) load(next)
    } catch (err) {
      alert((err as Error).message)
    }
  }

  return (
    <Modal onClose={onClose}>
      <div className="w-[600px]">
        <h2 className="text-2xl font-bold">Yedekler</h2>
        <p className={`mt-1 mb-4 ${error ? 'text-rose-300' : 'text-white/60'}`}>
          {error
            ? `Otomatik yedek alınamıyor: ${error}. Dosyaya kaydet.`
            : `10 saniyede bir otomatik alınır${okAt ? ` · son kontrol ${time(okAt)}` : ''}. Değişiklik yoksa aynı yedek tekrarlanmaz.`}
        </p>

        <ul className="h-[340px] overflow-auto space-y-1.5 pr-1">
          {listError && <li className="text-rose-300">Yedekler okunamadı.</li>}
          {list?.length === 0 && <li className="text-white/50">Henüz yedek yok. İlk değişiklikten sonra alınır.</li>}
          {list?.map((s, i) => (
            <li key={s.id} className="flex items-center gap-3 rounded-xl bg-white/[0.06] px-4 h-14">
              <span className="font-semibold tabular-nums">{time(s.id)}</span>
              <span className="mr-auto text-white/50 text-sm">
                {summary(s.json)}
                {i === 0 && ' · en yeni'}
              </span>
              {picked === s.id ? (
                <button
                  className={`${btnGhost} py-2 bg-amber-500 text-black`}
                  onClick={() => {
                    try {
                      load(parseBackup(s.json))
                    } catch (err) {
                      alert((err as Error).message)
                    }
                  }}
                >
                  Eminim, dön
                </button>
              ) : (
                <button className={`${btnGhost} py-2`} onClick={() => setPicked(s.id)}>
                  Bu ana dön
                </button>
              )}
            </li>
          ))}
        </ul>

        <p className="text-sm text-white/50 mt-4 mb-3">
          Otomatik yedekler bu iPad'de durur. Uygulama silinirse ya da iPad bozulursa onlar da gider; bunun için dosyaya kaydet.
        </p>
        <div className="flex gap-3">
          <button className={btnGhost} onClick={() => void exportBackup(data)}>
            Dosyaya kaydet
          </button>
          <button className={btnGhost} onClick={() => fileRef.current?.click()}>
            Dosyadan yükle
          </button>
          <button className={`${btnGhost} ml-auto`} onClick={onClose}>
            Kapat
          </button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} />
      </div>
    </Modal>
  )
}
