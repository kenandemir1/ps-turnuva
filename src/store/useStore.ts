import { create } from 'zustand'
import { defaultData } from '../data/defaults'
import { activeTeams, catalogTeam, resolveTeams, slug } from '../data/catalog'
import { MAX_TEAMS, type AppData, type Side, type Team, type TeamId } from '../types'
import { createRound, drawTeams, isRoundComplete, keepDrawnTeams, lastSitter } from '../lib/fixture'
import { uid } from '../lib/random'
import { HISTORY_LIMIT, clearPersisted, loadPersisted, savePersisted } from './persist'
import { clearSnapshots } from './snapshots'
import { publish } from './sync'

type Mutator = (draft: AppData) => void

interface StoreState {
  hydrated: boolean
  data: AppData
  /** Geri alma için önceki durumlar (en yenisi sonda) */
  history: AppData[]
  hydrate: () => Promise<void>
  /**
   * Tüm değişiklikler buradan geçer: snapshot alır, uygular, kaydeder.
   * undoable: false → "Geri al" adımı oluşturmaz (takım çekimi geri alınamaz).
   */
  commit: (fn: Mutator, opts?: { undoable?: boolean }) => void
  undo: () => void
  replaceAll: (next: AppData) => void
  /** Başka sekmeden ya da diskten gelen daha yeni durumu alır (tekrar kaydetmez) */
  adopt: (data: AppData, history: AppData[], force?: boolean) => void
  /** Her şeyi siler: turnuva, arşiv, ayarlar, geçmiş ve otomatik yedekler. Geri alınamaz. */
  wipeAll: () => Promise<void>

  setStake: (stake: number) => void
  renamePlayer: (id: string, name: string) => void
  addTeam: (name: string, rating?: number) => string | null
  updateTeam: (id: string, patch: Partial<Omit<Team, 'id'>>) => void
  removeTeam: (id: string) => void
  /** Birden çok takımı tek adımda açar/kapatır */
  setTeamsActive: (ids: TeamId[], active: boolean) => void

  startTournament: (stake: number) => void
  startNextRound: () => void
  /** Maçın takımlarını çeker. Zaten çekilmişse dokunmaz. Bu çağrıda çekildiyse true döner. */
  drawMatchTeams: (matchId: string) => boolean
  setResult: (matchId: string, winner: Side | null) => void
  finishTournament: () => void
  deleteArchived: (id: string) => void
  /** Süren turnuvayı arşive koymadan siler; oyuncular ve havuz kalır */
  discardTournament: () => void
}

const turkishDate = () =>
  new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })

/** Takımın kayıttaki hali; katalog takımına ilk kez dokunuluyorsa kayda ekler. */
function editableTeam(d: AppData, id: TeamId): Team | undefined {
  const saved = d.teams.find((t) => t.id === id)
  if (saved) return saved
  const c = catalogTeam(id)
  if (!c) return undefined
  const t: Team = { id, name: c.name, active: false }
  d.teams.push(t)
  return t
}

const findMatch = (d: AppData, matchId: string) =>
  d.tournament?.rounds.flatMap((r) => r.matches).find((m) => m.id === matchId)

const clone = <T,>(x: T): T => structuredClone(x)

export const useStore = create<StoreState>((set, getState) => {
  const persist = () => {
    const { data, history } = getState()
    void savePersisted(data, history)
    publish(data, history)
  }

  return {
    hydrated: false,
    data: defaultData(),
    history: [],

    hydrate: async () => {
      const { data, history } = await loadPersisted()
      // Kayıt okunamadıysa varsayılanı hemen yazma: okunamayan veri ezilmesin.
      set({ data: data ?? defaultData(), history, hydrated: true })
    },

    commit: (fn, { undoable = true } = {}) => {
      const { data, history, hydrated } = getState()
      // Yükleme bitmeden yazma yok: kayıtlı veriyi varsayılanla ezmeyelim.
      if (!hydrated) return
      const next = clone(data)
      fn(next)
      next.savedAt = Date.now()
      set({ data: next, history: undoable ? [...history, data].slice(-HISTORY_LIMIT) : history })
      persist()
    },

    undo: () => {
      const { data, history } = getState()
      if (!history.length) return
      const prev = history[history.length - 1]
      set({ data: { ...keepDrawnTeams(data, prev), savedAt: Date.now() }, history: history.slice(0, -1) })
      persist()
    },

    replaceAll: (next) => getState().commit((d) => Object.assign(d, clone(keepDrawnTeams(d, next)))),

    adopt: (data, history, force = false) => {
      const s = getState()
      if (s.hydrated && (force || data.savedAt > s.data.savedAt)) set({ data, history })
    },

    wipeAll: async () => {
      // Önce bellek: silme sürerken otomatik yedek eski veriyi geri yazmasın
      const data = defaultData()
      set({ data, history: [] })
      publish(data, [], true)
      await clearSnapshots()
      await clearPersisted()
    },

    setStake: (stake) =>
      getState().commit((d) => {
        d.stake = Math.max(0, Math.round(stake))
        d.stakeConfirmed = true
      }),

    renamePlayer: (id, name) =>
      getState().commit((d) => {
        const p = d.players.find((x) => x.id === id)
        if (p && name.trim()) p.name = name.trim()
      }),

    addTeam: (name, rating) => {
      const n = name.trim()
      const { data } = getState()
      if (!n || data.teams.filter((t) => t.custom).length >= MAX_TEAMS) return null
      const all = resolveTeams(data.teams)
      if (all.some((t) => t.name.toLocaleLowerCase('tr') === n.toLocaleLowerCase('tr')))
        return null
      let id = slug(n) || 'takim'
      while (all.some((t) => t.id === id)) id += '-x'
      getState().commit((d) => {
        d.teams.push({ id, name: n, rating, active: true, custom: true })
      })
      return id
    },

    updateTeam: (id, patch) =>
      getState().commit((d) => {
        const t = editableTeam(d, id)
        if (t) Object.assign(t, patch)
      }),

    setTeamsActive: (ids, active) =>
      getState().commit((d) => {
        for (const id of ids) {
          const t = editableTeam(d, id)
          if (t) t.active = active
        }
      }),

    removeTeam: (id) =>
      getState().commit((d) => {
        d.teams = d.teams.filter((t) => t.id !== id)
      }),

    startTournament: (stake) =>
      getState().commit((d) => {
        if (d.tournament) d.archive.push(d.tournament)
        d.stake = Math.max(0, Math.round(stake))
        d.stakeConfirmed = true
        d.tournament = {
          id: uid(),
          name: `Turnuva · ${turkishDate()}`,
          createdAt: Date.now(),
          rounds: [createRound(d.players.map((p) => p.id), 0)],
        }
      }),

    startNextRound: () =>
      getState().commit((d) => {
        const t = d.tournament
        if (!t) return
        const prev = t.rounds.at(-1)
        if (prev && !isRoundComplete(prev)) return
        t.rounds.push(
          createRound(d.players.map((p) => p.id), t.rounds.length, {
            previousLastSitter: lastSitter(prev),
          }),
        )
      }),

    drawMatchTeams: (matchId) => {
      const { data, hydrated, commit } = getState()
      const current = findMatch(data, matchId)
      const pool = activeTeams(data.teams)
      if (!hydrated || !current || (current.teamA && current.teamB) || pool.length < 2) return false
      commit(
        (d) => {
          const m = findMatch(d, matchId)!
          ;[m.teamA, m.teamB] = drawTeams(pool)
        },
        { undoable: false },
      )
      return true
    },

    setResult: (matchId, winner) =>
      getState().commit((d) => {
        const m = findMatch(d, matchId)
        if (!m) return
        m.winner = winner
        m.stakeAtResult = winner ? (m.stakeAtResult ?? d.stake) : null
        m.playedAt = winner ? Date.now() : null
      }),

    deleteArchived: (id) =>
      getState().commit((d) => {
        d.archive = d.archive.filter((t) => t.id !== id)
      }),

    discardTournament: () =>
      getState().commit((d) => {
        d.tournament = null
        d.stakeConfirmed = false
      }),

    finishTournament: () =>
      getState().commit((d) => {
        if (!d.tournament) return
        d.archive.push(d.tournament)
        d.tournament = null
        d.stakeConfirmed = false
      }),
  }
})
