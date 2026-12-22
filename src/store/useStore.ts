import { create } from 'zustand'
import { defaultData, slug } from '../data/defaults'
import { MAX_TEAMS, type AppData, type Side, type Team } from '../types'
import { createRound, isRoundComplete, lastSitter } from '../lib/fixture'
import { uid } from '../lib/random'
import { HISTORY_LIMIT, loadPersisted, savePersisted } from './persist'

type Mutator = (draft: AppData) => void

interface StoreState {
  hydrated: boolean
  data: AppData
  /** Geri alma için önceki durumlar (en yenisi sonda) */
  history: AppData[]
  hydrate: () => Promise<void>
  /** Tüm değişiklikler buradan geçer: snapshot alır, uygular, kaydeder. */
  commit: (fn: Mutator) => void
  undo: () => void
  replaceAll: (next: AppData) => void

  setStake: (stake: number) => void
  renamePlayer: (id: string, name: string) => void
  addTeam: (name: string, rating?: number) => string | null
  updateTeam: (id: string, patch: Partial<Omit<Team, 'id'>>) => void
  removeTeam: (id: string) => void

  startTournament: (stake: number) => void
  startNextRound: () => void
  setResult: (matchId: string, winner: Side | null) => void
  finishTournament: () => void
}

const turkishDate = () =>
  new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })

const clone = <T,>(x: T): T => structuredClone(x)

export const useStore = create<StoreState>((set, getState) => {
  const persist = () => {
    const { data, history } = getState()
    void savePersisted(data, history)
  }

  return {
    hydrated: false,
    data: defaultData(),
    history: [],

    hydrate: async () => {
      const { data, history } = await loadPersisted()
      set({ data: data ?? defaultData(), history, hydrated: true })
      if (!data) persist()
    },

    commit: (fn) => {
      const { data, history, hydrated } = getState()
      // Yükleme bitmeden yazma yok: kayıtlı veriyi varsayılanla ezmeyelim.
      if (!hydrated) return
      const next = clone(data)
      fn(next)
      next.savedAt = Date.now()
      set({ data: next, history: [...history, data].slice(-HISTORY_LIMIT) })
      persist()
    },

    undo: () => {
      const { history } = getState()
      if (!history.length) return
      const prev = history[history.length - 1]
      set({ data: { ...prev, savedAt: Date.now() }, history: history.slice(0, -1) })
      persist()
    },

    replaceAll: (next) => getState().commit((d) => Object.assign(d, clone(next))),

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
      if (!n || data.teams.length >= MAX_TEAMS) return null
      if (data.teams.some((t) => t.name.toLocaleLowerCase('tr') === n.toLocaleLowerCase('tr')))
        return null
      let id = slug(n) || 'takim'
      while (data.teams.some((t) => t.id === id)) id += '-x'
      getState().commit((d) => {
        d.teams.push({ id, name: n, rating, active: true, custom: true })
      })
      return id
    },

    updateTeam: (id, patch) =>
      getState().commit((d) => {
        const t = d.teams.find((x) => x.id === id)
        if (t) Object.assign(t, patch)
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
          rounds: [createRound(d.players.map((p) => p.id), d.teams.filter((t) => t.active), 0)],
        }
      }),

    startNextRound: () =>
      getState().commit((d) => {
        const t = d.tournament
        if (!t) return
        const prev = t.rounds.at(-1)
        if (prev && !isRoundComplete(prev)) return
        t.rounds.push(
          createRound(d.players.map((p) => p.id), d.teams.filter((x) => x.active), t.rounds.length, {
            previousLastSitter: lastSitter(prev),
          }),
        )
      }),

    setResult: (matchId, winner) =>
      getState().commit((d) => {
        for (const r of d.tournament?.rounds ?? [])
          for (const m of r.matches)
            if (m.id === matchId) {
              m.winner = winner
              m.stakeAtResult = winner ? (m.stakeAtResult ?? d.stake) : null
              m.playedAt = winner ? Date.now() : null
            }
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
