import { useState } from 'react'
import { useStore } from '../store/useStore'
import { useUi } from '../store/ui'
import { isRoundComplete, nextMatch } from '../lib/fixture'
import { computeStandings } from '../lib/stats'
import { exportBackup } from '../lib/backup'
import { Modal, PairNames, btnGhost, btnPrimary, fmtMoney, nameOf } from '../components/common'
import type { Match, TeamSnapshot } from '../types'

export function Fixture() {
  const { data, startNextRound, finishTournament, discardTournament } = useStore()
  const [resetting, setResetting] = useState(false)
  const { roundIndex, go } = useUi()
  const t = data.tournament
  if (!t) return null
  const ri = Math.min(roundIndex, t.rounds.length - 1)
  const round = t.rounds[ri]
  const matches = [...round.matches].sort((a, b) => a.order - b.order)
  const next = nextMatch(round)
  const complete = isRoundComplete(round)
  const isLast = ri === t.rounds.length - 1
  const played = matches.filter((m) => m.winner).length
  const standings = computeStandings(data.players, [round])

  const open = (m: Match) => go('match', { matchId: m.id, roundIndex: ri })

  return (
    <div className="h-full grid grid-cols-[1fr_360px] gap-6 p-6 min-h-0">
      <div className="flex flex-col min-h-0">
        <div className="flex items-center gap-2 mb-4">
          {t.rounds.map((r) => (
            <button
              key={r.id}
              onClick={() => go('fixture', { roundIndex: r.index })}
              className={`px-4 py-2 rounded-xl font-bold ${r.index === ri ? 'bg-sky-500' : 'bg-white/10 text-white/70'}`}
            >
              {r.index + 1}. Tur
            </button>
          ))}
          <span className="ml-3 text-white/50">
            {played}/{matches.length} maç oynandı
          </span>
          <button className={`${btnGhost} ml-auto py-2`} onClick={() => go('draw', { roundIndex: ri })}>
            Kurayı tekrar izle
          </button>
        </div>

        {next && (
          <button
            onClick={() => open(next)}
            className="glow mb-4 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 p-5 flex items-center gap-6 text-left active:scale-[0.99] transition"
          >
            <div className="text-white/80">
              <p className="text-xs uppercase tracking-widest">Sıradaki</p>
              <p className="text-3xl font-black">Maç {next.order + 1}</p>
            </div>
            <div className="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-4">
              <div className="text-right">
                {sideText(next.teamA, next.sideA, 'text-2xl font-black', 'text-white/80')}
              </div>
              <span className="text-xl font-black text-white/70">VS</span>
              <div>
                {sideText(next.teamB, next.sideB, 'text-2xl font-black', 'text-white/80')}
              </div>
            </div>
            <span className="text-lg font-bold bg-white text-indigo-700 rounded-xl px-5 py-3">Başla →</span>
          </button>
        )}

        {complete && (
          <div className="mb-4 rounded-2xl border border-emerald-400/40 whitespace-nowrap bg-emerald-500/10 p-5 flex items-center gap-4">
            <div className="mr-auto">
              <p className="text-2xl font-black">{ri + 1}. tur tamamlandı 🏁</p>
              <p className="text-white/70 whitespace-normal">Lider: {standings[0].player.name} · İstersen bir kopyasını iPad dışına da kaydet.</p>
            </div>
            <button className={btnGhost} onClick={() => exportBackup(data)}>
              Dosyaya kaydet
            </button>
            {isLast && (
              <>
                <button
                  className={btnPrimary}
                  onClick={() => {
                    startNextRound()
                    go('draw', { roundIndex: t.rounds.length })
                  }}
                >
                  {t.rounds.length + 1}. turu başlat
                </button>
                <button
                  className={btnGhost}
                  onClick={() => {
                    if (!confirm('Turnuva bitirilip arşive kaldırılsın mı?')) return
                    finishTournament()
                    go('home')
                  }}
                >
                  Turnuvayı bitir
                </button>
              </>
            )}
          </div>
        )}

        <div className="flex-1 overflow-auto pr-1 space-y-4">
          {[0, 1, 2].map((block) => (
            <section key={block}>
              <p className="text-xs uppercase tracking-widest text-white/40 mb-2">Blok {block + 1}</p>
              <div className="space-y-1.5">
                {matches.slice(block * 5, block * 5 + 5).map((m) => (
                  matchRow(m, m.id === next?.id, () => open(m))
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <aside className="rounded-2xl bg-white/5 border border-white/10 p-5 flex flex-col min-h-0">
        <div className="flex items-baseline mb-3">
          <h3 className="text-sm uppercase tracking-widest text-white/50 mr-auto">{ri + 1}. tur puan durumu</h3>
          <button className="text-sky-300 text-sm" onClick={() => go('standings')}>
            Detay →
          </button>
        </div>
        <table className="w-full">
          <thead>
            <tr className="text-white/40 text-xs uppercase">
              <th className="text-left font-normal pb-2">Oyuncu</th>
              <th className="font-normal">O</th>
              <th className="font-normal">P</th>
              <th className="text-right font-normal">Para</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((s, i) => (
              <tr key={s.player.id} className="border-t border-white/10">
                <td className="py-2.5 font-bold text-lg">
                  <span className="text-white/40 mr-2">{i + 1}</span>
                  {s.player.name}
                </td>
                <td className="text-center text-white/60">{s.played}</td>
                <td className="text-center text-2xl font-black">{s.points}</td>
                <td className={`text-right font-semibold ${s.money > 0 ? 'text-emerald-300' : s.money < 0 ? 'text-rose-300' : 'text-white/40'}`}>
                  {fmtMoney(s.money, data.currency, true)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-white/40 mt-auto pt-4">
          Galibiyet 3 puan · Maç başı {fmtMoney(data.stake, data.currency)}
        </p>
        <button className={`${btnGhost} mt-3 text-rose-300`} onClick={() => setResetting(true)}>
          Sıfırdan başla
        </button>
      </aside>

      {resetting && (
        <Modal onClose={() => setResetting(false)}>
          <div className="w-[460px]">
            <h2 className="text-2xl font-bold mb-2">Sıfırdan başlansın mı?</h2>
            <p className="text-white/70 mb-6">
              Bu turnuvanın bütün turları ve sonuçları silinir, arşive girmez. Oyuncular ve takım havuzu kalır. Vazgeçersen "Geri al" ile
              dönebilirsin.
            </p>
            <div className="flex justify-end gap-3">
              <button className={btnGhost} onClick={() => setResetting(false)}>
                Vazgeç
              </button>
              <button
                className={`${btnGhost} text-rose-300`}
                onClick={() => {
                  discardTournament()
                  go('home')
                }}
              >
                Sil ve sıfırdan başla
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )

  /** Takım çekilmediyse oyuncular öne çıkar */
  function sideText(team: TeamSnapshot | null, ids: string[], main: string, sub: string) {
    return team ? (
      <>
        <p className={main}>{team.name}</p>
        <PairNames players={data.players} ids={ids} className={sub} />
      </>
    ) : (
      <PairNames players={data.players} ids={ids} className={main} />
    )
  }

  function matchRow(m: Match, isNext: boolean, onOpen: () => void) {
    const side = (s: 'A' | 'B') => {
      const won = m.winner === s
      const lost = m.winner && !won
      return `${won ? 'text-emerald-300' : lost ? 'text-white/35' : ''}`
    }
    return (
      <button
        key={m.id}
        onClick={onOpen}
        className={`w-full grid grid-cols-[48px_1fr_32px_1fr_120px] items-center gap-3 rounded-xl px-4 py-2.5 text-left transition active:bg-white/15 ${
          isNext ? 'bg-sky-500/15 ring-1 ring-sky-400/60' : 'bg-white/[0.06]'
        }`}
      >
        <span className="text-white/40 font-bold">{m.order + 1}</span>
        <div className={`text-right ${side('A')}`}>
          {sideText(m.teamA, m.sideA, 'font-bold leading-tight', 'text-sm opacity-80')}
        </div>
        <span className="text-center text-xs text-white/40">{m.winner ? (m.winner === 'A' ? '◀' : '▶') : 'vs'}</span>
        <div className={side('B')}>
          {sideText(m.teamB, m.sideB, 'font-bold leading-tight', 'text-sm opacity-80')}
        </div>
        <span className="text-right text-sm text-white/50">💤 {nameOf(data.players, m.sitter)}</span>
      </button>
    )
  }
}
