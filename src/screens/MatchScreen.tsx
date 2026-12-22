import { useState } from 'react'
import { useStore } from '../store/useStore'
import { useUi } from '../store/ui'
import { nextMatch } from '../lib/fixture'
import { btnGhost, fmtMoney, nameOf } from '../components/common'
import type { Side, TeamSnapshot } from '../types'

/** Gösterimlik VS ekranı + kazanan girişi */
export function MatchScreen() {
  const { data, setResult } = useStore()
  const { matchId, roundIndex, go } = useUi()
  const [pick, setPick] = useState<Side | null>(null)
  const [editing, setEditing] = useState(false)

  const round = data.tournament?.rounds[roundIndex]
  const m = round?.matches.find((x) => x.id === matchId)
  if (!round || !m) return null

  const decided = m.winner && !editing
  const stake = m.stakeAtResult ?? data.stake
  const nxt = nextMatch(round)
  const upcoming = [...round.matches].sort((a, b) => a.order - b.order).find((x) => x.order === m.order + 1)

  const confirmPick = () => {
    if (!pick) return
    setResult(m.id, pick)
    setPick(null)
    setEditing(false)
  }

  const goTo = (id: string) => {
    setPick(null)
    setEditing(false)
    go('match', { matchId: id, roundIndex })
  }

  const sidePanel = (s: Side, team: TeamSnapshot, ids: string[]) => {
    const won = m.winner === s && !editing
    const lost = m.winner && m.winner !== s && !editing
    const picked = pick === s
    return (
      <button
        disabled={!!decided}
        onClick={() => setPick(s)}
        className={`relative flex flex-col items-center justify-center rounded-3xl p-8 transition border-2 ${
          picked
            ? 'border-sky-400 bg-sky-500/20 scale-[1.02]'
            : won
              ? 'border-emerald-400 bg-emerald-500/15'
              : lost
                ? 'border-transparent opacity-40'
                : 'border-white/10 bg-white/[0.04] active:bg-white/10'
        }`}
      >
        <div className="w-28 h-28 rounded-full grid place-items-center text-4xl font-black mb-5 bg-gradient-to-br from-white/25 to-white/5 border border-white/20">
          {team.name
            .replace(/\(.*\)/, '')
            .split(/\s+/)
            .filter((w) => w.length > 2 || /^[A-Z]{2,}$/.test(w))
            .slice(0, 2)
            .map((w) => w[0])
            .join('')
            .toUpperCase()}
        </div>
        <p className="text-5xl font-black text-center leading-tight fade-up">{team.name}</p>
        {team.rating != null && <p className="text-white/50 mt-2 text-lg">★ {team.rating}</p>}
        <div className="mt-6 flex gap-3">
          {ids.map((id) => (
            <span key={id} className="rounded-xl bg-white/10 px-5 py-2.5 text-2xl font-bold">
              {nameOf(data.players, id)}
            </span>
          ))}
        </div>
        {won && <span className="absolute top-5 right-5 text-emerald-300 font-black text-xl">KAZANDI ✓</span>}
        {picked && <span className="absolute top-5 right-5 text-sky-300 font-black text-xl">SEÇİLDİ</span>}
      </button>
    )
  }

  return (
    <div className="h-full flex flex-col p-6 gap-5">
      <div className="flex items-center gap-3">
        <button className={btnGhost} onClick={() => go('fixture', { roundIndex })}>
          ← Fikstür
        </button>
        <p className="ml-2 text-white/60 text-lg">
          {roundIndex + 1}. Tur · <span className="text-white font-bold">Maç {m.order + 1}</span> / {round.matches.length}
        </p>
        <p className="ml-auto text-lg">
          Bu maç oturan: <span className="font-bold">💤 {nameOf(data.players, m.sitter)}</span>
          {upcoming && <span className="text-white/50"> · sonraki maç: {nameOf(data.players, upcoming.sitter)}</span>}
        </p>
      </div>

      <div className="flex-1 grid grid-cols-[1fr_auto_1fr] items-stretch gap-6 min-h-0">
        {sidePanel('A', m.teamA, m.sideA)}
        <div className="grid place-items-center">
          <span className="vs-pulse text-7xl font-black italic text-sky-300 drop-shadow-[0_0_30px_rgba(56,189,248,.6)]">VS</span>
        </div>
        {sidePanel('B', m.teamB, m.sideB)}
      </div>

      <div className="h-20 flex items-center justify-center gap-4">
        {!decided && !pick && <p className="text-white/50 text-xl">Kazanan tarafa dokun · Kişi başı {fmtMoney(stake, data.currency)}</p>}
        {!decided && pick && (
          <>
            <button className={`${btnGhost} text-lg px-6 py-4`} onClick={() => setPick(null)}>
              Vazgeç
            </button>
            <button className="rounded-2xl bg-emerald-500 px-10 py-4 text-2xl font-black active:scale-95 transition" onClick={confirmPick}>
              {pick === 'A' ? m.teamA.name : m.teamB.name} kazandı · Onayla
            </button>
          </>
        )}
        {decided && (
          <>
            <button className={`${btnGhost} text-lg`} onClick={() => setEditing(true)}>
              Sonucu değiştir
            </button>
            {nxt ? (
              <button className="glow rounded-2xl bg-sky-500 px-10 py-4 text-2xl font-black active:scale-95 transition" onClick={() => goTo(nxt.id)}>
                Sıradaki maç ({nxt.order + 1}) →
              </button>
            ) : (
              <button className="rounded-2xl bg-sky-500 px-10 py-4 text-2xl font-black" onClick={() => go('standings')}>
                Tur bitti · Puan durumu →
              </button>
            )}
          </>
        )}
        {editing && (
          <button className={`${btnGhost} text-lg`} onClick={() => { setEditing(false); setPick(null) }}>
            Vazgeç
          </button>
        )}
      </div>
    </div>
  )
}
