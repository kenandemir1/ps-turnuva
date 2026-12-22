import { useState } from 'react'
import { useStore } from '../store/useStore'
import { useUi, type Screen } from '../store/ui'
import { useBackupStatus } from '../store/autoBackup'
import { BackupPanel } from './BackupPanel'
import { btnGhost } from './common'

export function TopBar({ persisted, onAskPersist }: { persisted: boolean | null; onAskPersist: () => void }) {
  const { data, history, undo } = useStore()
  const { screen, go } = useUi()
  const { okAt, error } = useBackupStatus()
  const [showBackups, setShowBackups] = useState(false)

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
    <>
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
        {persisted === false && (
          <button className={`${btnGhost} bg-amber-500/15 text-amber-300 text-sm`} onClick={onAskPersist}>
            Kalıcı kayıt izni ver
          </button>
        )}
        <button className={btnGhost} onClick={undo} disabled={!history.length}>
          ↶ Geri al
        </button>
        <button className={`${btnGhost} tabular-nums ${error ? 'bg-rose-600' : ''}`} onClick={() => setShowBackups(true)}>
          {error ? '⚠ Yedek alınamıyor' : okAt ? `Yedek ✓ ${new Date(okAt).toLocaleTimeString('tr-TR')}` : 'Yedekler'}
        </button>
      </header>
      {/* Header'daki backdrop-blur fixed konumu bozduğu için modal dışarıda */}
      {showBackups && <BackupPanel onClose={() => setShowBackups(false)} />}
    </>
  )
}
