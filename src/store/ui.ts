import { create } from 'zustand'

export type Screen = 'home' | 'pool' | 'draw' | 'fixture' | 'match' | 'standings'

interface UiState {
  screen: Screen
  matchId: string | null
  /** Hangi turun kurası/fikstürü gösteriliyor */
  roundIndex: number
  go: (screen: Screen, extra?: Partial<Pick<UiState, 'matchId' | 'roundIndex'>>) => void
}

export const useUi = create<UiState>((set) => ({
  screen: 'home',
  matchId: null,
  roundIndex: 0,
  go: (screen, extra) => set({ screen, ...extra }),
}))
