import { useRef, useState } from 'react'
import { useStore } from '../store/useStore'
import { useUi, type Screen } from '../store/ui'
import { exportBackup, readBackupFile } from '../lib/backup'
import { btnGhost } from './common'

export function TopBar({ persisted }: { persisted: boolean | null }) {
  const { data, history, undo, replaceAll } = useStore()
  const { screen, go } = useUi()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const flash = (m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(null), 3000)
  }

  const onExport = async () => {
    const r = await exportBackup(data)
    if (r !== 'cancelled') flash('Yedek oluşturuldu')
  }

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const next = await readBackupFile(f)
      if (!confirm('Mevcut veri yedektekiyle değiştirilecek. "Geri al" ile dönebilirsin. Devam?')) return
      replaceAll(next)
      go(next.tournament ? 'fixture' : 'home', { roundIndex: Math.max(0, (next.tournament?.rounds.length ?? 1) - 1) })
      flash('Yedek yüklendi')
    } catch (err) {
      alert((err as Error).message)
    }
  }

  const tabs: Array<[Screen, string]> = data.tournament
    ? [
        ['fixture', 'Fikstür'],
        ['standings', 'Puan Durumu'],
        ['pool', 'Havuz'],
      ]
    : [
        ['home', 'Turnuva'],
        ['pool', 'Havuz'],
      ]

  return (
    <header className="flex items-center gap-2 px-6 py-3 border-b border-white/10 bg-[#0a0f1e]/70 backdrop-blur">
      <h1 className="text-xl font-black tracking-tight mr-4">
        <span className="text-sky-400">★</span> PS Turnuva
      </h1>
      <nav className="flex gap-1 mr-auto">
        {tabs.map(([s, label]) => (
          <button
            key={s}
            onClick={() => go(s)}
            className={`px-4 py-2.5 rounded-xl font-semibold transition ${
              screen === s || (s === 'fixture' && screen === 'match') ? 'bg-white text-[#0a0f1e]' : 'text-white/70 active:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>
      {msg && <span className="text-sm text-sky-300 mr-2">{msg}</span>}
      {persisted === false && (
        <span className="text-xs px-2 py-1 rounded-full bg-amber-500/15 text-amber-300 mr-1" title="Tarayıcı kalıcı kayıt izni vermedi">
          Sık yedek al
        </span>
      )}
      <button className={btnGhost} onClick={undo} disabled={!history.length}>
        ↶ Geri al
      </button>
      <button className={`${btnGhost} bg-sky-600/80`} onClick={onExport}>
        Yedekle
      </button>
      <button className={btnGhost} onClick={() => fileRef.current?.click()}>
        Yükle
      </button>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
    </header>
  )
}
