import { APP_ID, SCHEMA_VERSION, type AppData, type Team } from '../types'
import { catalogTeam } from '../data/catalog'
import { EVENT_DATE, tournamentName } from '../lib/eventDate'

/**
 * Eski kayıtları güncel şemaya yükseltir.
 * v2: takım listesi FC 27 kataloğuna taşındı, kayıtta sadece dokunulan takımlar ve
 *     kullanıcının değiştirdiği reytingler duruyor. Match.teamA/teamB null olabiliyor
 *     (takımlar maç ekranında çekiliyor); eski turlarda çekilmiş takımlar korunur.
 */
export function migrate(d: AppData): AppData {
  const out = { ...d }
  if (out.version < 2) {
    out.teams = out.teams.map((t): Team => {
      const c = catalogTeam(t.id)
      if (!c) return { ...t, custom: true }
      const base = { id: t.id, name: c.name, active: t.active }
      return t.rating === undefined || t.rating === c.rating ? base : { ...base, rating: t.rating }
    })
  }
  // Turnuva gecesinden önce açılmış, süren turnuvanın tarihini düzelt (arşive dokunma)
  if (out.tournament && out.tournament.createdAt < EVENT_DATE.getTime())
    out.tournament = { ...out.tournament, name: tournamentName(out.tournament.createdAt) }
  out.version = SCHEMA_VERSION
  return out
}

/** Açılışta uygulamayı çökertecek yarım/bozuk kayıtları ayıklar. */
export function isUsable(x: unknown): x is AppData {
  const d = x as AppData | null
  return (
    !!d &&
    d.app === APP_ID &&
    typeof d.version === 'number' &&
    Array.isArray(d.players) &&
    d.players.length === 5 &&
    d.players.every((p) => p && typeof p.id === 'string' && typeof p.name === 'string') &&
    Array.isArray(d.teams) &&
    Array.isArray(d.archive) &&
    [...(d.tournament ? [d.tournament] : []), ...d.archive].every(
      (t) => t && Array.isArray(t.rounds) && t.rounds.every((r) => r && Array.isArray(r.matches)),
    )
  )
}

export class BackupError extends Error {}

export function parseBackup(text: string): AppData {
  let obj: unknown
  try {
    obj = JSON.parse(text)
  } catch {
    throw new BackupError('Dosya geçerli bir JSON değil.')
  }
  const d = obj as Partial<AppData> | null
  if (!d || d.app !== APP_ID) throw new BackupError('Bu dosya bir PS Turnuva yedeği değil.')
  if (typeof d.version !== 'number' || d.version > SCHEMA_VERSION)
    throw new BackupError('Yedek, uygulamanın bu sürümünden daha yeni.')
  if (!isUsable(d)) throw new BackupError('Yedek dosyası eksik ya da bozuk.')
  return migrate(d)
}
