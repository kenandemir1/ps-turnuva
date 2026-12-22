import { useState } from 'react'
import { useStore } from '../store/useStore'
import { useUi } from '../store/ui'
import { computeStandings } from '../lib/stats'
import { StakeDialog, btnGhost, btnPrimary, fmtMoney } from '../components/common'

export function Home() {
  const { data, renamePlayer, startTournament, deleteArchived } = useStore()
  const go = useUi((s) => s.go)
  const [asking, setAsking] = useState(false)
  const active = data.teams.filter((t) => t.active)
  const card = 'rounded-2xl bg-white/5 border border-white/10 p-6'

  return (
    <div className="max-w-5xl mx-auto p-8 space-y-6">
      <div className="text-center py-6">
        <p className="uppercase tracking-[0.4em] text-sky-300/80 text-sm mb-2">2v2 · 5 oyuncu · 15 maç / tur</p>
        <h2 className="text-6xl font-black tracking-tight">Yeni Turnuva</h2>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <section className={card}>
          <h3 className="text-sm uppercase tracking-widest text-white/50 mb-4">Oyuncular</h3>
          <div className="space-y-2">
            {data.players.map((p, i) => (
              <div key={p.id} className="flex items-center gap-3">
                <span className="w-8 text-white/40 text-right">{i + 1}</span>
                <input
                  key={p.name}
                  defaultValue={p.name}
                  onBlur={(e) => e.target.value.trim() !== p.name && renamePlayer(p.id, e.target.value)}
                  className="flex-1 rounded-lg bg-white/10 px-4 py-3 text-xl font-semibold outline-none focus:ring-2 ring-sky-400"
                />
              </div>
            ))}
          </div>
        </section>

        <section className={`${card} flex flex-col`}>
          <h3 className="text-sm uppercase tracking-widest text-white/50 mb-4">Takım havuzu</h3>
          <p className="text-6xl font-black">
            {active.length}
            <span className="text-2xl text-white/50"> aktif takım</span>
          </p>
          <p className="text-white/60 mt-2">Takımlar, her maçtan önce kurayla havuzdan tamamen rastgele çekilir. Reroll yok.</p>
          <button className={`${btnGhost} mt-auto self-start`} onClick={() => go('pool')}>
            Havuzu düzenle →
          </button>
        </section>
      </div>

      <div className="flex justify-center pt-2">
        <button className={`${btnPrimary} text-2xl px-12 py-6`} disabled={active.length < 2} onClick={() => setAsking(true)}>
          Turnuvayı başlat
        </button>
      </div>

      {data.archive.length > 0 && (
        <section className={card}>
          <h3 className="text-sm uppercase tracking-widest text-white/50 mb-4">Geçmiş turnuvalar</h3>
          <ul className="divide-y divide-white/10">
            {[...data.archive].reverse().map((t) => {
              const st = computeStandings(data.players, t.rounds)
              const champ = st[0]
              return (
                <li key={t.id} className="py-3 flex items-center gap-4">
                  <span className="flex-1">{t.name}</span>
                  <span className="text-white/50">{t.rounds.length} tur</span>
                  <span className="font-semibold">🏆 {champ?.player.name} ({champ?.points} P)</span>
                  <span className="text-white/60 text-sm">
                    {st
                      .filter((s) => s.money)
                      .map((s) => `${s.player.name} ${fmtMoney(s.money, data.currency, true)}`)
                      .join(' · ')}
                  </span>
                  <button
                    className="w-10 h-10 shrink-0 rounded-lg text-white/40 active:bg-red-500/30 active:text-white"
                    onClick={() => confirm(`${t.name} silinsin mi?`) && deleteArchived(t.id)}
                    aria-label={`${t.name} sil`}
                  >
                    ✕
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {asking && (
        <StakeDialog
          title="Maç başı kişi başı kaç TL?"
          confirmLabel="Kurayı çek"
          initial={data.stake}
          currency={data.currency}
          onClose={() => setAsking(false)}
          onConfirm={(v) => {
            startTournament(v)
            setAsking(false)
            go('draw', { roundIndex: 0 })
          }}
        />
      )}
    </div>
  )
}
