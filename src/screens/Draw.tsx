import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../store/useStore'
import { useUi } from '../store/ui'
import { PairNames, btnGhost, btnPrimary, nameOf } from '../components/common'

/**
 * Gösterimlik CL kura ekranı. Sonuç önceden çekilip kaydedildi;
 * burada sadece açıklanıyor.
 *  1) Oturma sırası: kâseden 5 top
 *  2) 15 maçın takımları sırayla açılır
 */
const INTRO_MS = 1800
const SITTER_MS = 1900
const TEAM_MS = 420

export function Draw() {
  const { data } = useStore()
  const { roundIndex, go } = useUi()
  const round = data.tournament?.rounds[roundIndex]
  const [step, setStep] = useState(0)

  const matches = useMemo(() => (round ? [...round.matches].sort((a, b) => a.order - b.order) : []), [round])
  const sitters = round?.sitterOrder ?? []
  const total = 1 + sitters.length + matches.length // intro + 5 + 15

  useEffect(() => {
    if (step >= total) return
    const ms = step === 0 ? INTRO_MS : step <= sitters.length ? SITTER_MS : TEAM_MS
    const t = setTimeout(() => setStep((s) => s + 1), ms)
    return () => clearTimeout(t)
  }, [step, total, sitters.length])

  if (!round) return null
  const done = step >= total
  const sitterPhase = step >= 1 && step <= sitters.length
  const revealedSitters = Math.min(Math.max(step - 1, 0), sitters.length) + (sitterPhase ? 1 : 0)
  const currentSitter = sitterPhase ? sitters[step - 1] : null
  const revealedTeams = Math.max(0, step - 1 - sitters.length)
  const finish = () => go('fixture', { roundIndex })

  return (
    <div className="h-full flex flex-col p-8 gap-6">
      <div className="flex items-center">
        <div className="mr-auto">
          <p className="uppercase tracking-[0.5em] text-sky-300/80 text-sm">{data.tournament?.name}</p>
          <h2 className="text-5xl font-black tracking-tight">KURA ÇEKİMİ · {roundIndex + 1}. TUR</h2>
        </div>
        {!done && (
          <button className={btnGhost} onClick={() => setStep(total)}>
            Atla ⏭
          </button>
        )}
      </div>

      {step === 0 && (
        <div className="flex-1 grid place-items-center">
          <div className="text-center reveal">
            <div className="text-8xl mb-4">★</div>
            <p className="text-3xl font-light tracking-[0.3em] text-white/80">KURA BAŞLIYOR</p>
          </div>
        </div>
      )}

      {sitterPhase && (
        <div className="flex-1 grid grid-cols-[1fr_380px] gap-8 items-center">
          <div className="flex flex-col items-center gap-6">
            <div className="h-40 grid place-items-center">
              {currentSitter && (
                <div key={currentSitter} className="reveal rounded-2xl bg-white text-[#0a0f1e] px-14 py-6 shadow-2xl" style={{ animationDelay: '.7s' }}>
                  <p className="text-sm uppercase tracking-widest text-[#0a0f1e]/60 text-center">{step}. oturan</p>
                  <p className="text-6xl font-black">{nameOf(data.players, currentSitter)}</p>
                </div>
              )}
            </div>
            <div className="relative bowl rounded-b-[50%] rounded-t-[40%] w-[360px] h-[220px]">
              {sitters.slice(step - 1).map((id, i) => (
                <span
                  key={id}
                  className={`absolute w-14 h-14 rounded-full ball ${i === 0 ? 'rise' : 'jiggle'}`}
                  style={{
                    left: 60 + ((i * 71) % 220),
                    top: 70 + ((i * 37) % 90),
                    animationDelay: i === 0 ? '0s' : `${i * 0.15}s`,
                  }}
                />
              ))}
            </div>
          </div>
          <SitterList names={sitters.slice(0, revealedSitters - 1).map((id) => nameOf(data.players, id))} />
        </div>
      )}

      {step > sitters.length && (
        <div className="flex-1 min-h-0 grid grid-cols-[1fr_300px] gap-6">
          <div className="grid grid-cols-3 gap-3 content-start overflow-auto">
            {matches.map((m, i) => {
              const shown = i < revealedTeams
              return (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3 transition ${shown ? 'bg-white/10 border-white/20' : 'bg-white/[0.03] border-white/5'}`}
                >
                  <div className="flex justify-between text-xs text-white/50 mb-1">
                    <span>Maç {m.order + 1}</span>
                    <span>oturan: {nameOf(data.players, m.sitter)}</span>
                  </div>
                  {shown ? (
                    <div className="reveal">
                      <p className="font-bold leading-tight">
                        {m.teamA.name} <PairNames players={data.players} ids={m.sideA} className="block text-xs font-normal text-white/50" />
                      </p>
                      <p className="text-xs text-sky-300">vs</p>
                      <p className="font-bold leading-tight">
                        {m.teamB.name} <PairNames players={data.players} ids={m.sideB} className="block text-xs font-normal text-white/50" />
                      </p>
                    </div>
                  ) : (
                    <div className="flex gap-2 py-2">
                      <span className="w-8 h-8 rounded-full ball opacity-60" />
                      <span className="w-8 h-8 rounded-full ball opacity-60" />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="flex flex-col gap-4">
            <SitterList names={sitters.map((id) => nameOf(data.players, id))} />
            {done && (
              <button className={`${btnPrimary} glow mt-auto text-2xl py-6`} onClick={finish}>
                Fikstüre git →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function SitterList({ names }: { names: string[] }) {
  return (
    <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
      <p className="text-sm uppercase tracking-widest text-white/50 mb-3">Oturma sırası</p>
      <ol className="space-y-2">
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="flex items-center gap-3 h-10">
            <span className="w-8 h-8 rounded-full bg-sky-500/20 text-sky-300 grid place-items-center font-bold">{i + 1}</span>
            {names[i] ? <span className="text-2xl font-bold slide-in">{names[i]}</span> : <span className="text-white/20">—</span>}
          </li>
        ))}
      </ol>
      <p className="text-xs text-white/40 mt-3">Sıra 3 blokta tekrarlanır: herkes 4 maç oynar, 1 maç dinlenir.</p>
    </div>
  )
}
