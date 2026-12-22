import type { Team, TeamId } from '../types'
import { FC27_LEAGUES } from './fc27'

export const slug = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Havuz ekranında ve kurada kullanılan, katalogla birleştirilmiş takım */
export interface PoolTeam extends Team {
  /** Katalog ligi; elle eklenen takımlarda null */
  league: string | null
}

export const LEAGUES = FC27_LEAGUES.map(({ id, name }) => ({ id, name }))

export const CATALOG: PoolTeam[] = FC27_LEAGUES.flatMap((l) =>
  l.teams.map(([name, rating]) => ({
    id: slug(name),
    name,
    rating,
    active: false,
    league: l.id,
  })),
)

const byId = new Map(CATALOG.map((t) => [t.id, t]))
export const catalogTeam = (id: TeamId) => byId.get(id)

/**
 * Kayıtta sadece kullanıcının dokunduğu takımlar durur (kayıt ve geçmiş küçük kalsın diye);
 * geri kalanlar katalogdan kapalı gelir. Kayıtta reyting yoksa katalogdaki geçerlidir.
 */
export function resolveTeams(saved: Team[]): PoolTeam[] {
  const savedById = new Map(saved.map((t) => [t.id, t]))
  return [
    ...CATALOG.map((c) => {
      const s = savedById.get(c.id)
      return s ? { ...c, active: s.active, rating: s.rating ?? c.rating } : c
    }),
    ...saved.filter((t) => !byId.has(t.id)).map((t) => ({ ...t, league: null })),
  ]
}

export const activeTeams = (saved: Team[]) => resolveTeams(saved).filter((t) => t.active)
