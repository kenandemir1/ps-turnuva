import { useState } from 'react'
import { useStore } from '../store/useStore'
import { MAX_TEAMS } from '../types'
import { btn, btnPrimary } from '../components/common'

export function Pool() {
  const { data, addTeam, updateTeam, removeTeam } = useStore()
  const [name, setName] = useState('')
  const [rating, setRating] = useState('')
  const [err, setErr] = useState<string | null>(null)

  const teams = [...data.teams].sort(
    (a, b) => Number(b.active) - Number(a.active) || (b.rating ?? 0) - (a.rating ?? 0) || a.name.localeCompare(b.name, 'tr'),
  )
  const activeCount = data.teams.filter((t) => t.active).length
  const full = data.teams.length >= MAX_TEAMS

  const onAdd = () => {
    const r = rating ? Number(rating) : undefined
    const id = addTeam(name, r)
    if (!id) setErr(full ? `En fazla ${MAX_TEAMS} takım.` : 'Bu isimde takım zaten var ya da isim boş.')
    else {
      setName('')
      setRating('')
      setErr(null)
    }
  }

  return (
    <div className="max-w-5xl mx-auto p-8">
      <div className="flex items-end gap-4 mb-6">
        <div className="mr-auto">
          <h2 className="text-4xl font-black">Takım havuzu</h2>
          <p className="text-white/60 mt-1">
            {activeCount} aktif · {data.teams.length}/{MAX_TEAMS} takım
            {data.tournament && ' · Değişiklikler sadece sonraki kuralarda geçerli'}
          </p>
        </div>
        <button className={`${btn} bg-white/10 px-4 py-3`} onClick={() => useStore.getState().commit((d) => d.teams.forEach((t) => (t.active = true)))}>
          Hepsini aç
        </button>
      </div>

      <div className="flex gap-3 mb-2 rounded-2xl bg-white/5 border border-white/10 p-4">
        <input
          placeholder="Takım adı"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onAdd()}
          className="flex-1 rounded-lg bg-white/10 px-4 py-3 text-lg outline-none focus:ring-2 ring-sky-400"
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
      {err && <p className="text-amber-300 mb-2">{err}</p>}
      {activeCount < 2 && <p className="text-amber-300 mb-2">Kura için en az 2 aktif takım gerekli.</p>}

      <ul className="grid grid-cols-2 gap-2 mt-4">
        {teams.map((t) => (
          <li
            key={t.id}
            className={`flex items-center gap-3 rounded-xl px-4 py-2 border transition ${
              t.active ? 'bg-white/10 border-white/15' : 'bg-white/[0.03] border-white/5 text-white/40'
            }`}
          >
            <button
              role="switch"
              aria-checked={t.active}
              onClick={() => updateTeam(t.id, { active: !t.active })}
              className={`relative w-14 h-8 rounded-full transition shrink-0 ${t.active ? 'bg-sky-500' : 'bg-white/15'}`}
            >
              <span className={`absolute top-1 w-6 h-6 rounded-full bg-white transition-all ${t.active ? 'left-7' : 'left-1'}`} />
            </button>
            <span className="flex-1 font-semibold truncate">{t.name}</span>
            <input
              key={`${t.id}-${t.rating ?? ''}`}
              inputMode="numeric"
              placeholder="—"
              defaultValue={t.rating ?? ''}
              onBlur={(e) => {
                const v = e.target.value.replace(/\D/g, '')
                const r = v ? Number(v) : undefined
                if (r !== t.rating) updateTeam(t.id, { rating: r })
              }}
              className="w-14 rounded-md bg-white/10 px-2 py-1.5 text-center outline-none focus:ring-2 ring-sky-400"
            />
            <button
              className="w-9 h-9 rounded-lg text-white/40 active:bg-red-500/30 active:text-white"
              onClick={() => confirm(`${t.name} silinsin mi?`) && removeTeam(t.id)}
              aria-label="Sil"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
