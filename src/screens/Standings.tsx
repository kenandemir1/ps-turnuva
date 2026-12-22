import { useState } from 'react'
import { useStore } from '../store/useStore'
import { computeStandings, settle, POINTS_PER_WIN } from '../lib/stats'
import { StakeDialog, btnGhost, fmtMoney } from '../components/common'

type Scope = 'total' | number

export function Standings() {
  const { data, setStake } = useStore()
  const t = data.tournament
  const [scope, setScope] = useState<Scope>('total')
  const [editStake, setEditStake] = useState(false)
  if (!t) return null

  const rounds = scope === 'total' ? t.rounds : [t.rounds[scope]].filter(Boolean)
  const st = computeStandings(data.players, rounds)
  const transfers = settle(st)
  const maxPts = Math.max(1, ...st.map((s) => s.points))

  return (
    <div className="max-w-6xl mx-auto p-6 xl:p-8 grid grid-cols-[1fr_300px] xl:grid-cols-[1fr_380px] gap-6">
      <section>
        <div className="flex items-center gap-2 mb-5">
          <h2 className="text-4xl font-black mr-auto">Puan durumu</h2>
          {t.rounds.length > 1 &&
            (['total', ...t.rounds.map((r) => r.index)] as Scope[]).map((s) => (
              <button
                key={String(s)}
                onClick={() => setScope(s)}
                className={`px-4 py-2 rounded-xl font-bold ${scope === s ? 'bg-sky-500' : 'bg-white/10 text-white/70'}`}
              >
                {s === 'total' ? 'Toplam' : `${s + 1}. Tur`}
              </button>
            ))}
        </div>
        <div className="space-y-2">
          {st.map((s, i) => (
            <div key={s.player.id} className={`relative overflow-hidden rounded-2xl border px-4 xl:px-6 py-4 flex items-center gap-3 xl:gap-5 ${i === 0 && s.points ? 'border-amber-300/50 bg-amber-300/10' : 'border-white/10 bg-white/5'}`}>
              <div className="absolute inset-y-0 left-0 bg-sky-400/10" style={{ width: `${(s.points / maxPts) * 100}%` }} />
              <span className="relative w-7 xl:w-10 text-3xl font-black text-white/40">{i + 1}</span>
              <span className="relative flex-1 min-w-0 truncate text-2xl xl:text-3xl font-black">
                {s.player.name} {i === 0 && s.points > 0 && '👑'}
              </span>
              <Stat label="O" v={s.played} />
              <Stat label="G" v={s.wins} />
              <Stat label="M" v={s.losses} />
              <Stat label="Puan" v={s.points} big />
              <span className={`relative w-28 xl:w-36 text-right text-xl xl:text-2xl whitespace-nowrap font-black ${s.money > 0 ? 'text-emerald-300' : s.money < 0 ? 'text-rose-300' : 'text-white/40'}`}>
                {fmtMoney(s.money, data.currency, true)}
              </span>
            </div>
          ))}
        </div>
        <p className="text-white/40 text-sm mt-3">Galibiyet {POINTS_PER_WIN} puan. Eşitlikte para, sonra isim sırası.</p>
      </section>

      <aside className="space-y-4">
        <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
          <p className="text-sm uppercase tracking-widest text-white/50 mb-2">Maç başı / kişi</p>
          <div className="flex items-center">
            <p className="text-4xl font-black mr-auto">{fmtMoney(data.stake, data.currency)}</p>
            <button className={btnGhost} onClick={() => setEditStake(true)}>
              Değiştir
            </button>
          </div>
          <p className="text-xs text-white/40 mt-2">Değişiklik sadece bundan sonra girilen sonuçlara uygulanır.</p>
        </div>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
          <p className="text-sm uppercase tracking-widest text-white/50 mb-3">Hesaplaşma {scope === 'total' ? '(toplam)' : `(${scope + 1}. tur)`}</p>
          {transfers.length === 0 ? (
            <p className="text-white/40">Henüz borç yok.</p>
          ) : (
            <ul className="space-y-2">
              {transfers.map((x, i) => (
                <li key={i} className="flex items-center gap-2 text-lg">
                  <span className="font-bold text-rose-300">{x.from.name}</span>
                  <span className="text-white/40">→</span>
                  <span className="font-bold text-emerald-300 mr-auto">{x.to.name}</span>
                  <span className="font-black">{fmtMoney(x.amount, data.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {editStake && (
        <StakeDialog
          title="Maç başı kişi başı tutar"
          confirmLabel="Kaydet"
          initial={data.stake}
          currency={data.currency}
          onClose={() => setEditStake(false)}
          onConfirm={(v) => {
            setStake(v)
            setEditStake(false)
          }}
        />
      )}
    </div>
  )
}

function Stat({ label, v, big }: { label: string; v: number; big?: boolean }) {
  return (
    <div className={`relative text-center ${big ? 'w-16 xl:w-20' : 'w-9 xl:w-12'}`}>
      <p className="text-[10px] uppercase tracking-widest text-white/40">{label}</p>
      <p className={big ? 'text-4xl font-black' : 'text-xl font-semibold text-white/80'}>{v}</p>
    </div>
  )
}
