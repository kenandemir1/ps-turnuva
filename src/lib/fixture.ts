import type { AppData, Match, PlayerId, Round, Team, TeamSnapshot } from '../types'
import { cryptoRng, randInt, shuffle, uid, type Rng } from './random'

/**
 * 5 oyunculu 2v2 tur:
 * - 10 ikili, her ikili karşı olabileceği 3 ikiliyle birer kez → 15 maç
 * - Her oyuncu 12 oynar, 3 oturur
 * - Oturma sırası rastgele bir permütasyon; 5'erli 3 blokta aynen tekrarlanır
 *   → herkes 4 maç oynar, 1 maç dinlenir (en eşit dağılım)
 * - Bir oyuncu oturduğunda kalan 4 kişinin 3 farklı bölünüşü bloklara rastgele dağıtılır
 */
export const PLAYERS_PER_ROUND = 5
export const MATCHES_PER_ROUND = 15

type Pair = [PlayerId, PlayerId]

/** 4 kişiyi 2v2 bölmenin 3 yolu */
export function splitsOfFour([a, b, c, d]: PlayerId[]): Array<[Pair, Pair]> {
  return [
    [[a, b], [c, d]],
    [[a, c], [b, d]],
    [[a, d], [b, c]],
  ]
}

export interface GenerateOptions {
  rng?: Rng
  /** Önceki turun son maçında oturan; yeni tur onunla başlamaz */
  previousLastSitter?: PlayerId | null
}

export interface Pairing {
  order: number
  sitter: PlayerId
  sideA: Pair
  sideB: Pair
}

export function generatePairings(players: PlayerId[], opts: GenerateOptions = {}): {
  sitterOrder: PlayerId[]
  pairings: Pairing[]
} {
  if (players.length !== PLAYERS_PER_ROUND) throw new Error('Tam olarak 5 oyuncu gerekli')
  const rng = opts.rng ?? cryptoRng
  const sitterOrder = shuffle(players, rng)
  const prev = opts.previousLastSitter
  if (prev && sitterOrder[0] === prev) {
    // ilk oturanı rastgele başka bir pozisyonla değiştir
    const j = 1 + randInt(sitterOrder.length - 1, rng)
    ;[sitterOrder[0], sitterOrder[j]] = [sitterOrder[j], sitterOrder[0]]
  }

  // Her oturan için 3 bölünüşü karıştır: blok k → bölünüş k
  const splitsBySitter = new Map(
    sitterOrder.map((s) => [s, shuffle(splitsOfFour(players.filter((p) => p !== s)), rng)]),
  )

  const pairings: Pairing[] = []
  for (let block = 0; block < 3; block++) {
    sitterOrder.forEach((sitter, i) => {
      const [p, q] = splitsBySitter.get(sitter)![block]
      const flip = rng() < 0.5
      pairings.push({
        order: block * PLAYERS_PER_ROUND + i,
        sitter,
        sideA: flip ? q : p,
        sideB: flip ? p : q,
      })
    })
  }
  return { sitterOrder, pairings }
}

const snap = (t: Team): TeamSnapshot => ({ id: t.id, name: t.name, rating: t.rating })

/** Bir maç için iki farklı rastgele takım. Turlar/maçlar arası tekrar serbest. */
export function drawTeams(pool: Team[], rng: Rng = cryptoRng): [TeamSnapshot, TeamSnapshot] {
  if (pool.length < 2) throw new Error('Havuzda en az 2 aktif takım olmalı')
  const i = randInt(pool.length, rng)
  let j = randInt(pool.length - 1, rng)
  if (j >= i) j++
  return [snap(pool[i]), snap(pool[j])]
}

/**
 * Reroll yok: `from`'da çekilmiş takımları, aynı maç `to`'da henüz çekilmemişse oraya taşır.
 * "Geri al" ya da eski bir yedeğe dönmek takımları yeniden çektirmesin diye.
 */
export function keepDrawnTeams(from: AppData, to: AppData): AppData {
  const drawn = new Map(
    (from.tournament?.rounds ?? []).flatMap((r) => r.matches.filter((m) => m.teamA && m.teamB).map((m) => [m.id, m])),
  )
  if (!to.tournament || !drawn.size) return to
  return {
    ...to,
    tournament: {
      ...to.tournament,
      rounds: to.tournament.rounds.map((r) => ({
        ...r,
        matches: r.matches.map((m) => {
          const d = drawn.get(m.id)
          return d && !(m.teamA && m.teamB) ? { ...m, teamA: d.teamA, teamB: d.teamB } : m
        }),
      })),
    },
  }
}

/** Eşleşmeler tur başında belli olur; takımlar maç ekranında "Kura çek" ile çekilir. */
export function createRound(
  players: PlayerId[],
  index: number,
  opts: GenerateOptions = {},
): Round {
  const rng = opts.rng ?? cryptoRng
  const { sitterOrder, pairings } = generatePairings(players, { ...opts, rng })
  const matches: Match[] = pairings.map((p, k) => ({
    id: uid() + '-' + k,
    order: p.order,
    sideA: p.sideA,
    sideB: p.sideB,
    sitter: p.sitter,
    teamA: null,
    teamB: null,
    winner: null,
    stakeAtResult: null,
    playedAt: null,
  }))
  return { id: uid(), index, createdAt: Date.now(), sitterOrder, matches }
}

export const lastSitter = (r: Round | undefined) =>
  r ? [...r.matches].sort((a, b) => a.order - b.order).at(-1)!.sitter : null

export const isRoundComplete = (r: Round) => r.matches.every((m) => m.winner)
export const nextMatch = (r: Round) =>
  [...r.matches].sort((a, b) => a.order - b.order).find((m) => !m.winner) ?? null
