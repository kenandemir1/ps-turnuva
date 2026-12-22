import { APP_ID, SCHEMA_VERSION, type AppData, type Player, type Team } from '../types'
import { slug } from './catalog'

export const DEFAULT_PLAYER_NAMES = ['Kenan', 'Faruk', 'Berkay', 'Eray', 'Hasan']

/** İlk açılışta havuzda açık gelen takımlar. Diğer FC 27 takımları kapalı gelir (fc27.ts). */
const DEFAULT_ACTIVE = [
  'Bayern München',
  'Real Madrid',
  'FC Barcelona',
  'Paris Saint-Germain',
  'Manchester City',
  'Liverpool',
  'Arsenal',
  'Lombardia FC (Inter)',
  'Borussia Dortmund',
  'Manchester United',
  'Bayer Leverkusen',
  'AS Roma',
  'SSC Napoli',
  'Atlético de Madrid',
  'Galatasaray',
  'Chelsea',
  'Newcastle United',
  'Tottenham Hotspur',
  'SL Benfica',
  'Como 1907',
  'Milano FC (Milan)',
  'Fenerbahçe',
  'Villarreal CF',
  'Real Betis',
  'Athletic Club',
  'RC Deportivo',
  'Brentford',
  'Nottingham Forest',
  'Trabzonspor',
  'Beşiktaş',
]

export function defaultTeams(): Team[] {
  return DEFAULT_ACTIVE.map((name) => ({ id: slug(name), name, active: true }))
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
