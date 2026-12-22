import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore'
import { useUi } from '../store/ui'
import { nextMatch } from '../lib/fixture'
import { cryptoRng, shuffle } from '../lib/random'
import { activeTeams } from '../data/catalog'
import { btnGhost, fmtMoney, nameOf } from '../components/common'
import type { Side, TeamSnapshot } from '../types'

const TICK_MS = 80
/** Takımların açıldığı adımlar */
const STOP_A = 24
const STOP_B = 46
const END = 54

/** Maç kurası + VS ekranı + kazanan girişi. Takımlar "Kura çek"e basıldığı an çekilir ve kaydedilir. */
export function MatchScreen() {
  const { data, setResult, drawMatchTeams } = useStore()
  const { matchId, roundIndex, go } = useUi()
  const [pick, setPick] = useState<Side | null>(null)
  const [editing, setEditing] = useState(false)
  /** Süren kura gösterimi. Sonuç çoktan kaydedildi; isimler sadece görüntü olarak döner. */
  const [roll, setRoll] = useState<{ id: string; names: string[]; tick: number } | null>(null)

  // Bitince roll silinmiyor: silinseydi animasyon sınıfı değişir, isimler ikinci kez canlanırdı
  const rollingId = roll && roll.tick < END ? roll.id : null
  useEffect(() => {
    if (!rollingId) return
    const t = setInterval(() => setRoll((r) => r && { ...r, tick: r.tick + 1 }), TICK_MS)
    return () => clearInterval(t)
  }, [rollingId])

  const round = data.tournament?.rounds[roundIndex]
  const m = round?.matches.find((x) => x.id === matchId)
  if (!round || !m) return null

  const { teamA, teamB } = m
  const pool = activeTeams(data.teams)
  const rolling = roll && rollingId === m.id ? roll : null
  const ready = !!teamA && !!teamB && !rolling

  const draw = () => {
    if (drawMatchTeams(m.id)) setRoll({ id: m.id, names: shuffle(pool, cryptoRng).map((t) => t.name), tick: 0 })
  }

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
    setRoll(null)
    go('match', { matchId: id, roundIndex })
  }

  const sidePanel = (s: Side, team: TeamSnapshot | null, ids: string[]) => {
    const won = m.winner === s && !editing
    const lost = m.winner && m.winner !== s && !editing
    const picked = pick === s
    const stop = s === 'A' ? STOP_A : STOP_B
    const shown = team && (!rolling || rolling.tick >= stop) ? team : null
    const entrance = roll?.id === m.id ? 'reveal' : 'fade-up'
    return (
      <button
        disabled={!!decided || !ready}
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
        {shown ? (
          <div
            key={`${m.id}-logo`}
            className={`${entrance} w-28 h-28 rounded-full grid place-items-center text-4xl font-black mb-5 bg-gradient-to-br from-white/25 to-white/5 border border-white/20`}
          >
            {shown.name
              .replace(/\(.*\)/, '')
              .split(/\s+/)
              .filter((w) => w.length > 2 || /^[A-Z]{2,}$/.test(w))
              .slice(0, 2)
              .map((w) => w[0])
              .join('')
              .toUpperCase()}
          </div>
        ) : (
          <div key={`${m.id}-ball`} className={`ball w-28 h-28 rounded-full mb-5 ${rolling ? 'jiggle' : ''}`} />
        )}
        <div className="h-32 w-full grid place-items-center overflow-hidden">
          {shown ? (
            <p key={m.id} className={`text-5xl font-black text-center leading-tight ${entrance}`}>
              {shown.name}
            </p>
          ) : rolling ? (
            <p className="text-4xl font-black text-center leading-tight text-white/60">
              {rolling.names[(rolling.tick + (s === 'A' ? 0 : 1)) % rolling.names.length]}
            </p>
          ) : (
            <p className="text-5xl font-black text-white/25">?</p>
          )}
        </div>
        <p className="h-7 text-white/50 text-lg">{shown?.rating != null && `★ ${shown.rating}`}</p>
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
        {sidePanel('A', teamA, m.sideA)}
        <div className="grid place-items-center">
          <span className="vs-pulse text-7xl font-black italic text-sky-300 drop-shadow-[0_0_30px_rgba(56,189,248,.6)]">VS</span>
        </div>
        {sidePanel('B', teamB, m.sideB)}
      </div>

      <div className="h-20 flex items-center justify-center gap-4">
        {!teamA && pool.length >= 2 && (
          <button className="glow rounded-2xl bg-sky-500 px-14 py-4 text-3xl font-black active:scale-95 transition" onClick={draw}>
            Kura çek
          </button>
        )}
        {!teamA && pool.length < 2 && (
          <>
            <p className="text-xl font-bold">Kura için havuzda en az 2 aktif takım olmalı.</p>
            <button className={btnGhost} onClick={() => go('pool')}>
              Havuzu düzenle
            </button>
          </>
        )}
        {rolling && <p className="text-white/60 text-xl">Kura çekiliyor…</p>}
        {ready && !decided && !pick && <p className="text-white/50 text-xl">Kazanan tarafa dokun · Kişi başı {fmtMoney(stake, data.currency)}</p>}
        {ready && !decided && pick && (
          <>
            <button className={`${btnGhost} text-lg px-6 py-4`} onClick={() => setPick(null)}>
              Vazgeç
            </button>
            <button className="rounded-2xl bg-emerald-500 px-10 py-4 text-2xl font-black active:scale-95 transition" onClick={confirmPick}>
              {pick === 'A' ? teamA.name : teamB.name} kazandı · Onayla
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
