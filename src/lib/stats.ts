import type { Match, Player, PlayerId, Round } from '../types'

export const POINTS_PER_WIN = 3

export interface Standing {
  player: Player
  played: number
  wins: number
  losses: number
  points: number
  /** Net para (+ alacak, − borç) */
  money: number
}

export function winnersLosers(m: Match): { winners: PlayerId[]; losers: PlayerId[] } | null {
  if (!m.winner) return null
  return m.winner === 'A'
    ? { winners: m.sideA, losers: m.sideB }
    : { winners: m.sideB, losers: m.sideA }
}

export function computeStandings(players: Player[], rounds: Round[]): Standing[] {
  const rows = new Map<PlayerId, Standing>(
    players.map((p) => [p.id, { player: p, played: 0, wins: 0, losses: 0, points: 0, money: 0 }]),
  )
  for (const r of rounds)
    for (const m of r.matches) {
      const wl = winnersLosers(m)
      if (!wl) continue
      const stake = m.stakeAtResult ?? 0
      for (const id of wl.winners) {
        const s = rows.get(id)
        if (!s) continue
        s.played++
        s.wins++
        s.points += POINTS_PER_WIN
        s.money += stake
      }
      for (const id of wl.losers) {
        const s = rows.get(id)
        if (!s) continue
        s.played++
        s.losses++
        s.money -= stake
      }
    }
  return [...rows.values()].sort(
    (a, b) => b.points - a.points || b.money - a.money || a.player.name.localeCompare(b.player.name, 'tr'),
  )
}

export interface Transfer {
  from: Player
  to: Player
  amount: number
}

/** En az sayıda transferle hesaplaşma (açgözlü: en büyük borçlu → en büyük alacaklı) */
export function settle(standings: Standing[]): Transfer[] {
  const debtors = standings.filter((s) => s.money < 0).map((s) => ({ p: s.player, v: -s.money }))
  const creditors = standings.filter((s) => s.money > 0).map((s) => ({ p: s.player, v: s.money }))
  const out: Transfer[] = []
  while (debtors.length && creditors.length) {
    debtors.sort((a, b) => b.v - a.v)
    creditors.sort((a, b) => b.v - a.v)
    const d = debtors[0]
    const c = creditors[0]
    const amt = Math.min(d.v, c.v)
    out.push({ from: d.p, to: c.p, amount: amt })
    d.v -= amt
    c.v -= amt
    if (d.v === 0) debtors.shift()
    if (c.v === 0) creditors.shift()
  }
  return out
}

/** Oyuncunun bu turda sıradaki oturuşuna kaç maç var (0 = şu an oturuyor) */
export function matchesUntilSit(round: Round, player: PlayerId, fromOrder: number): number | null {
  const m = [...round.matches].sort((a, b) => a.order - b.order).find((x) => x.order >= fromOrder && x.sitter === player)
  return m ? m.order - fromOrder : null
}
