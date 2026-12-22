import { describe, expect, it } from 'vitest'
import { createRound, generatePairings, lastSitter, drawTeams } from './fixture'
import { computeStandings, settle } from './stats'
import { seeded } from './random'
import { defaultPlayers, defaultTeams } from '../data/defaults'
import { activeTeams } from '../data/catalog'

const players = defaultPlayers()
const ids = players.map((p) => p.id)
const pool = activeTeams(defaultTeams())
const key = (a: string[], b: string[]) => [[...a].sort().join('+'), [...b].sort().join('+')].sort().join(' vs ')

describe('fikstür', () => {
  for (let seed = 1; seed <= 300; seed++) {
    it(`seed ${seed}: kurallar`, () => {
      const { pairings, sitterOrder } = generatePairings(ids, { rng: seeded(seed) })
      expect(pairings).toHaveLength(15)
      // 15 benzersiz eşleşme
      expect(new Set(pairings.map((p) => key(p.sideA, p.sideB))).size).toBe(15)
      // her maçta 5 farklı kişi
      for (const p of pairings) expect(new Set([...p.sideA, ...p.sideB, p.sitter]).size).toBe(5)
      // her ikili 3 kez takım
      const pairCount = new Map<string, number>()
      for (const p of pairings)
        for (const s of [p.sideA, p.sideB]) {
          const k = [...s].sort().join('+')
          pairCount.set(k, (pairCount.get(k) ?? 0) + 1)
        }
      expect(pairCount.size).toBe(10)
      expect([...pairCount.values()].every((v) => v === 3)).toBe(true)
      // oturma: herkes 3 kez, aralık tam 5
      for (const id of ids) {
        const sits = pairings.filter((p) => p.sitter === id).map((p) => p.order)
        expect(sits).toHaveLength(3)
        expect(sits[1] - sits[0]).toBe(5)
        expect(sits[2] - sits[1]).toBe(5)
      }
      expect(new Set(sitterOrder).size).toBe(5)
    })
  }

  it('yeni tur önceki son oturanla başlamaz', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const r1 = createRound(ids, 0, { rng: seeded(seed) })
      const prev = lastSitter(r1)!
      const r2 = createRound(ids, 1, { rng: seeded(seed * 7 + 1), previousLastSitter: prev })
      expect(r2.matches.find((m) => m.order === 0)!.sitter).not.toBe(prev)
    }
  })

  it('tur kurulurken takım çekilmez', () => {
    const r = createRound(ids, 0, { rng: seeded(1) })
    expect(r.matches.every((m) => m.teamA === null && m.teamB === null)).toBe(true)
  })

  it('takımlar: maç içinde farklı, havuzdan', () => {
    const rng = seeded(3)
    const t = Array.from({ length: 5000 }, () => drawTeams(pool, rng))
    const ids = new Set(pool.map((x) => x.id))
    for (const [a, b] of t) {
      expect(a.id).not.toBe(b.id)
      expect(ids.has(a.id) && ids.has(b.id)).toBe(true)
    }
    // her takım çıkabiliyor
    expect(new Set(t.flatMap(([a, b]) => [a.id, b.id])).size).toBe(pool.length)
  })
})

describe('puan ve para', () => {
  it('tam tur: toplam para 0, herkes 12 maç, hesaplaşma dengeli', () => {
    const r = createRound(ids, 0, { rng: seeded(42) })
    r.matches.forEach((m, i) => {
      m.winner = i % 3 === 0 ? 'B' : 'A'
      m.stakeAtResult = i < 8 ? 200 : 300
    })
    const st = computeStandings(players, [r])
    expect(st.reduce((s, x) => s + x.money, 0)).toBe(0)
    expect(st.every((s) => s.played === 12 && s.wins + s.losses === 12)).toBe(true)
    expect(st.reduce((s, x) => s + x.wins, 0)).toBe(30)
    const tr = settle(st)
    const net = new Map(ids.map((id) => [id, 0]))
    for (const t of tr) {
      net.set(t.from.id, net.get(t.from.id)! - t.amount)
      net.set(t.to.id, net.get(t.to.id)! + t.amount)
    }
    for (const s of st) expect(net.get(s.player.id)).toBe(s.money)
    expect(tr.length).toBeLessThanOrEqual(4)
  })
})
