import { useEffect, useState, type ReactNode } from 'react'
import type { Player, PlayerId } from '../types'

export const btn =
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold active:scale-95 transition disabled:opacity-30 disabled:active:scale-100'
export const btnPrimary = `${btn} bg-sky-500 text-white px-6 py-4 text-lg`
export const btnGhost = `${btn} bg-white/10 px-4 py-3`

export const fmtMoney = (v: number, cur = 'TL', signed = false) =>
  `${signed && v > 0 ? '+' : ''}${v.toLocaleString('tr-TR')} ${cur}`

export const nameOf = (players: Player[], id: PlayerId) => players.find((p) => p.id === id)?.name ?? '?'

export function Stars() {
  // CL havası: arka planda hafif yıldızlar
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#14306b_0%,#0a0f1e_55%)]" />
      {Array.from({ length: 60 }, (_, i) => {
        const x = (i * 97) % 100
        const y = (i * 53) % 100
        const s = 1 + ((i * 7) % 3)
        return (
          <span
            key={i}
            className="absolute rounded-full bg-white star"
            style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${(i % 10) * 0.4}s` }}
          />
        )
      })}
    </div>
  )
}

export function Modal({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="rounded-3xl bg-[#111a33] border border-white/15 p-8 min-w-[440px] max-h-[96vh] overflow-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}

export function StakeDialog({
  initial,
  currency,
  title,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  initial: number
  currency: string
  title: string
  confirmLabel: string
  onConfirm: (v: number) => void
  onClose: () => void
}) {
  const [v, setV] = useState(String(initial))
  const n = Number(v.replace(/\D/g, ''))
  const valid = v !== '' && Number.isFinite(n)
  return (
    <Modal onClose={onClose}>
      <h2 className="text-2xl font-bold mb-1">{title}</h2>
      <p className="text-white/60 mb-6">Kazanan ikilinin her biri, kaybeden taraftan bu kadar alır.</p>
      <div className="flex items-center gap-3 mb-4">
        <button className={`${btnGhost} text-2xl w-16 h-16`} onClick={() => setV(String(Math.max(0, n - 50)))}>
          −
        </button>
        <input
          inputMode="numeric"
          className="flex-1 h-16 rounded-xl bg-white/10 text-center text-4xl font-black outline-none focus:ring-2 ring-sky-400"
          value={v}
          onChange={(e) => setV(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && valid && onConfirm(n)}
        />
        <span className="text-2xl text-white/60">{currency}</span>
        <button className={`${btnGhost} text-2xl w-16 h-16`} onClick={() => setV(String(n + 50))}>
          +
        </button>
      </div>
      <div className="flex gap-2 mb-8">
        {[0, 50, 100, 200, 500].map((x) => (
          <button key={x} className={`${btnGhost} flex-1 ${n === x ? 'ring-2 ring-sky-400' : ''}`} onClick={() => setV(String(x))}>
            {x}
          </button>
        ))}
      </div>
      <div className="flex gap-3 justify-end">
        <button className={btnGhost} onClick={onClose}>
          Vazgeç
        </button>
        <button className={btnPrimary} disabled={!valid} onClick={() => onConfirm(n)}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

export function PairNames({ players, ids, className = '' }: { players: Player[]; ids: PlayerId[]; className?: string }) {
  return <span className={className}>{ids.map((id) => nameOf(players, id)).join(' & ')}</span>
}
