export const SCHEMA_VERSION = 1
export const APP_ID = 'ps-turnuva'
export const MAX_TEAMS = 100

export type PlayerId = string
export type TeamId = string
export type Side = 'A' | 'B'

export interface Player {
  id: PlayerId
  name: string
}

export interface Team {
  id: TeamId
  name: string
  rating?: number
  /** Kura havuzunda mı? */
  active: boolean
  /** Kullanıcının elle eklediği takım */
  custom?: boolean
}

/** Maçta çekilen takımın kopyası: havuz sonradan değişse de maç bozulmasın */
export interface TeamSnapshot {
  id: TeamId
  name: string
  rating?: number
}

export interface Match {
  id: string
  /** Tur içindeki sıra (0..14) */
  order: number
  sideA: [PlayerId, PlayerId]
  sideB: [PlayerId, PlayerId]
  sitter: PlayerId
  teamA: TeamSnapshot
  teamB: TeamSnapshot
  winner: Side | null
  /** Sonuç girildiği andaki kişi başı tutar */
  stakeAtResult: number | null
  playedAt: number | null
}

export interface Round {
  id: string
  index: number
  createdAt: number
  sitterOrder: PlayerId[]
  matches: Match[]
}

export interface Tournament {
  id: string
  name: string
  createdAt: number
  rounds: Round[]
}

export interface AppData {
  app: typeof APP_ID
  version: number
  savedAt: number
  players: Player[]
  teams: Team[]
  /** Maç başı kişi başı tutar */
  stake: number
  /** Kullanıcı başlangıçta tutarı onayladı mı */
  stakeConfirmed: boolean
  currency: string
  tournament: Tournament | null
  archive: Tournament[]
}
