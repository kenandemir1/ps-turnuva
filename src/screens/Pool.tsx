import { useState } from 'react'
import { useStore } from '../store/useStore'
import { LEAGUES, resolveTeams, type PoolTeam } from '../data/catalog'
import { MAX_TEAMS } from '../types'
import { btnGhost, btnPrimary } from '../components/common'

const ACTIVE = 'aktif'
const CUSTOM = 'eklenen'

export function Pool() {
  const { data, addTeam, updateTeam, removeTeam, setTeamsActive } = useStore()
  const [tab, setTab] = useState(ACTIVE)
  const [name, setName] = useState('')
  const [rating, setRating] = useState('')
  const [err, setErr] = useState<string | null>(null)

  const all = resolveTeams(data.teams)
  const active = all.filter((t) => t.active)
  const custom = all.filter((t) => t.league === null)
  const full = custom.length >= MAX_TEAMS

  const inTab = (id: string) => (id === ACTIVE ? active : id === CUSTOM ? custom : all.filter((t) => t.league === id))
  const teams = inTab(tab).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.name.localeCompare(b.name, 'tr'))
  const tabs = [{ id: ACTIVE, name: 'Aktif takımlar' }, { id: CUSTOM, name: 'Eklediklerim' }, ...LEAGUES]
  const allOn = teams.length > 0 && teams.every((t) => t.active)

  const onAdd = () => {
    const id = addTeam(name, rating ? Number(rating) : undefined)
    if (!id) setErr(full ? `En fazla ${MAX_TEAMS} takım eklenebilir.` : 'Bu isimde takım zaten var ya da isim boş.')
    else {
      setName('')
      setRating('')
      setErr(null)
    }
  }

  return (
    <div className="h-full grid grid-cols-[250px_1fr] gap-6 p-6 min-h-0">
      <nav role="tablist" aria-label="Ligler" className="overflow-auto space-y-1 pr-1">
        {tabs.map((t) => {
          const list = inTab(t.id)
          const on = list.filter((x) => x.active).length
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`w-full flex items-center gap-2 rounded-xl px-4 h-12 text-left font-semibold ${
                tab === t.id ? 'bg-white text-[#0a0f1e]' : 'text-white/70 active:bg-white/10'
              }`}
            >
              <span className="flex-1 truncate">{t.name}</span>
              <span className={`text-sm tabular-nums ${tab === t.id ? 'opacity-60' : on ? 'text-sky-300' : 'text-white/30'}`}>
                {t.id === ACTIVE ? on : `${on}/${list.length}`}
              </span>
            </button>
          )
        })}
      </nav>

      <section className="flex flex-col min-h-0">
        <div className="flex items-center gap-3 mb-4">
          <div className="mr-auto">
            <h2 className="text-3xl font-black">{tabs.find((t) => t.id === tab)!.name}</h2>
            <p className="text-white/60">
              Kurada {active.length} takım var
              {data.tournament && ' · Değişiklik, takımları henüz çekilmemiş maçlarda geçerli'}
            </p>
          </div>
          {tab !== ACTIVE && teams.length > 0 && (
            <button className={btnGhost} onClick={() => setTeamsActive(teams.map((t) => t.id), !allOn)}>
              {allOn ? 'Hepsini kapat' : 'Hepsini aç'}
            </button>
          )}
        </div>

        {tab === CUSTOM && (
          <div className="flex gap-3 mb-4">
            <input
              placeholder="Takım adı"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onAdd()}
              className="flex-1 min-w-0 rounded-lg bg-white/10 px-4 py-3 text-lg outline-none focus:ring-2 ring-sky-400"
            />
            <input
              placeholder="Reyting"
              inputMode="numeric"
              value={rating}
              onChange={(e) => setRating(e.target.value.replace(/\D/g, '').slice(0, 2))}
              className="w-32 rounded-lg bg-white/10 px-4 py-3 text-lg outline-none focus:ring-2 ring-sky-400"
            />
            <button className={`${btnPrimary} py-3`} disabled={full || !name.trim()} onClick={onAdd}>
              Ekle
            </button>
          </div>
        )}
        {tab === CUSTOM && err && <p className="text-amber-300 mb-2">{err}</p>}
        {active.length < 2 && <p className="text-amber-300 mb-2">Kura için en az 2 aktif takım gerekli.</p>}

        <ul key={tab} className="flex-1 min-h-0 overflow-auto grid grid-cols-2 gap-2 content-start pr-1">
          {teams.map((t) => teamRow(t))}
        </ul>
      </section>
    </div>
  )

  function teamRow(t: PoolTeam) {
    return (
      <li
        key={t.id}
        className={`flex items-center gap-3 rounded-xl px-4 py-2 border transition ${
          t.active ? 'bg-white/10 border-white/15' : 'bg-white/[0.03] border-white/5'
        }`}
      >
        <button
          role="switch"
          aria-checked={t.active}
          aria-label={t.name}
          onClick={() => updateTeam(t.id, { active: !t.active })}
          className="flex flex-1 min-w-0 items-center gap-3 py-1 text-left"
        >
          <span className={`relative w-14 h-8 rounded-full transition shrink-0 ${t.active ? 'bg-sky-500' : 'bg-white/15'}`}>
            <span className={`absolute top-1 w-6 h-6 rounded-full bg-white transition-all ${t.active ? 'left-7' : 'left-1'}`} />
          </span>
          <span className={`flex-1 font-semibold truncate ${t.active ? '' : 'text-white/60'}`}>{t.name}</span>
        </button>
        <input
          key={`${t.id}-${t.rating ?? ''}`}
          inputMode="numeric"
          placeholder="—"
          aria-label={`${t.name} reytingi`}
          defaultValue={t.rating ?? ''}
          onBlur={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(0, 2)
            const r = v ? Number(v) : undefined
            // Boş bırakılırsa katalogdaki reytinge döner
            if (r === undefined) e.target.value = String(t.rating ?? '')
            if (r !== t.rating) updateTeam(t.id, { rating: r })
          }}
          className="w-14 rounded-md bg-white/10 px-2 py-1.5 text-center outline-none focus:ring-2 ring-sky-400"
        />
        {t.league === null && (
          <button
            className="w-9 h-9 rounded-lg text-white/40 active:bg-red-500/30 active:text-white"
            onClick={() => confirm(`${t.name} silinsin mi?`) && removeTeam(t.id)}
            aria-label={`${t.name} sil`}
          >
            ✕
          </button>
        )}
      </li>
    )
  }
}
