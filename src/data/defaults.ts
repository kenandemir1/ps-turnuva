import { APP_ID, SCHEMA_VERSION, type AppData, type Player, type Team } from '../types'

export const DEFAULT_PLAYER_NAMES = ['Kenan', 'Faruk', 'Berkay', 'Eray', 'Hasan']

/**
 * FC 27 erkek kulüp reytingleri (fifauteam.com, Aralık 2026).
 * Kadro güncellemeleriyle değişebilir; uygulamadan düzenlenebilir.
 * Trabzonspor ve Beşiktaş reytingi bilinmiyor, oyunda bakıp girilebilir.
 */
const ACTIVE: Array<[string, number | undefined]> = [
  ['Bayern München', 86],
  ['Real Madrid', 86],
  ['FC Barcelona', 86],
  ['Paris Saint-Germain', 86],
  ['Manchester City', 85],
  ['Liverpool', 85],
  ['Arsenal', 84],
  ['Lombardia FC (Inter)', 83],
  ['Borussia Dortmund', 82],
  ['Manchester United', 82],
  ['Bayer Leverkusen', 81],
  ['AS Roma', 81],
  ['SSC Napoli', 81],
  ['Atlético de Madrid', 81],
  ['Galatasaray', 81],
  ['Chelsea', 81],
  ['Newcastle United', 81],
  ['Tottenham Hotspur', 81],
  ['SL Benfica', 80],
  ['Como 1907', 79],
  ['Milano FC (Milan)', 79],
  ['Fenerbahçe', 79],
  ['Villarreal CF', 79],
  ['Real Betis', 79],
  ['Athletic Club', 79],
  ['RC Deportivo', 79],
  ['Brentford', 79],
  ['Nottingham Forest', 79],
  ['Trabzonspor', undefined],
  ['Beşiktaş', undefined],
]

/** Havuzda hazır duran ama kapalı gelen takımlar (78) */
const INACTIVE: Array<[string, number | undefined]> = [
  ['Juventus', 78],
  ['Bergamo Calcio (Atalanta)', 78],
  ['PSV', 78],
  ['Sporting CP', 78],
  ['FC Porto', 78],
  ['VfB Stuttgart', 78],
  ['Real Sociedad', 78],
  ['Al Nassr', 78],
]

const slug = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export function defaultTeams(): Team[] {
  return [
    ...ACTIVE.map(([name, rating]) => ({ id: slug(name), name, rating, active: true })),
    ...INACTIVE.map(([name, rating]) => ({ id: slug(name), name, rating, active: false })),
  ]
}

export function defaultPlayers(): Player[] {
  return DEFAULT_PLAYER_NAMES.map((name) => ({ id: slug(name), name }))
}

export function defaultData(): AppData {
  return {
    app: APP_ID,
    version: SCHEMA_VERSION,
    savedAt: 0,
    players: defaultPlayers(),
    teams: defaultTeams(),
    stake: 200,
    stakeConfirmed: false,
    currency: 'TL',
    tournament: null,
    archive: [],
  }
}

export { slug }
