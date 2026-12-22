import { describe, expect, it, beforeEach } from 'vitest'
import { useStore } from './useStore'
import { HISTORY_LIMIT } from './persist'
import { parseBackup, BackupError } from './schema'
import { defaultData } from '../data/defaults'
import { CATALOG, activeTeams, resolveTeams } from '../data/catalog'
import { tournamentName } from '../lib/eventDate'
import type { AppData } from '../types'

describe('store', () => {
  beforeEach(async () => {
    useStore.setState({ hydrated: false, data: defaultData(), history: [] })
    await useStore.getState().hydrate()
  })

  it('varsayılan havuz 30 aktif takım, benzersiz id', () => {
    const teams = resolveTeams(useStore.getState().data.teams)
    expect(teams).toHaveLength(CATALOG.length)
    expect(teams.filter((t) => t.active)).toHaveLength(30)
    expect(teams.filter((t) => t.active).every((t) => t.rating)).toBe(true)
    expect(new Set(teams.map((t) => t.id)).size).toBe(teams.length)
    expect(teams.find((t) => t.name === 'Beşiktaş')).toMatchObject({ id: 'besiktas', rating: 76, league: 'super-lig' })
  })

  it('commit + undo', () => {
    const s = useStore.getState()
    s.setStake(250)
    expect(useStore.getState().data.stake).toBe(250)
    expect(useStore.getState().data.stakeConfirmed).toBe(true)
    useStore.getState().undo()
    expect(useStore.getState().data.stake).toBe(200)
    expect(useStore.getState().history).toHaveLength(0)
  })

  it('hydrate bitmeden commit yazmaz', () => {
    useStore.setState({ hydrated: false })
    useStore.getState().setStake(999)
    expect(useStore.getState().data.stake).not.toBe(999)
  })

  it('geçmiş sınırlı', () => {
    for (let i = 0; i < HISTORY_LIMIT + 10; i++) useStore.getState().setStake(i)
    expect(useStore.getState().history).toHaveLength(HISTORY_LIMIT)
  })

  it('takım ekleme: katalogdakiyle çakışmaz, 100 sınırı', () => {
    const s = useStore.getState()
    expect(s.addTeam('göztepe')).toBeNull()
    expect(s.addTeam('Mahalle SK')).toBe('mahalle-sk')
    expect(s.addTeam('mahalle sk')).toBeNull()
    for (let i = 1; i < 100; i++) expect(useStore.getState().addTeam(`T${i}`)).not.toBeNull()
    expect(useStore.getState().addTeam('Fazla')).toBeNull()
  })

  it('yedek doğrulama', () => {
    const d = defaultData()
    expect(parseBackup(JSON.stringify(d)).players).toHaveLength(5)
    expect(() => parseBackup('{}')).toThrow(BackupError)
    expect(() => parseBackup('xx')).toThrow(BackupError)
    expect(() => parseBackup(JSON.stringify({ ...d, version: 99 }))).toThrow(BackupError)
    expect(() => parseBackup(JSON.stringify({ ...d, tournament: {} }))).toThrow(BackupError)
  })

  it('havuz: katalog takımı aç/kapat, lig toplu açma tek geri al adımı', () => {
    const st = () => useStore.getState()
    const active = () => activeTeams(st().data.teams)
    st().updateTeam('goztepe', { active: true })
    expect(active().find((t) => t.id === 'goztepe')?.rating).toBe(68)
    st().updateTeam('goztepe', { rating: 70 })
    expect(active().find((t) => t.id === 'goztepe')?.rating).toBe(70)
    const lig = CATALOG.filter((t) => t.league === 'super-lig').map((t) => t.id)
    st().setTeamsActive(lig, true)
    expect(active().filter((t) => t.league === 'super-lig')).toHaveLength(18)
    st().undo()
    expect(active().filter((t) => t.league === 'super-lig')).toHaveLength(5)
  })

  describe('maç anında takım çekimi', () => {
    const st = () => useStore.getState()
    const matches = () => st().data.tournament!.rounds.at(-1)!.matches
    beforeEach(() => st().startTournament(200))

    it('sadece açılan maça çeker, ikinci kez çekmez', () => {
      const id = matches()[0].id
      expect(st().drawMatchTeams(id)).toBe(true)
      const { teamA, teamB } = matches()[0]
      expect(teamA!.id).not.toBe(teamB!.id)
      expect(matches().slice(1).every((m) => !m.teamA && !m.teamB)).toBe(true)
      for (let i = 0; i < 20; i++) expect(st().drawMatchTeams(id)).toBe(false)
      expect(matches()[0]).toMatchObject({ teamA, teamB })
    })

    it('o anki havuzdan çeker', () => {
      st().setTeamsActive(activeTeams(st().data.teams).map((t) => t.id), false)
      expect(st().drawMatchTeams(matches()[0].id)).toBe(false)
      st().setTeamsActive(['goztepe', 'samsunspor'], true)
      expect(st().drawMatchTeams(matches()[0].id)).toBe(true)
      expect([matches()[0].teamA!.id, matches()[0].teamB!.id].sort()).toEqual(['goztepe', 'samsunspor'])
    })

    it('geri al ve eski yedeğe dönmek yeniden çektirmez', () => {
      const old = structuredClone(st().data)
      const id = matches()[0].id
      const steps = st().history.length
      st().setStake(300)
      st().drawMatchTeams(id)
      expect(st().history).toHaveLength(steps + 1)
      const { teamA, teamB } = matches()[0]
      st().setResult(id, 'A')
      st().undo()
      expect(matches()[0]).toMatchObject({ winner: null, teamA, teamB })
      st().undo()
      expect(st().data.stake).toBe(200)
      expect(matches()[0]).toMatchObject({ teamA, teamB })
      st().replaceAll(old)
      expect(matches()[0]).toMatchObject({ teamA, teamB })
    })
  })

  it('turnuva tarihi: önce açılan 2 Ocak 2027, sonrası kendi günü; eski kayıt düzelir', () => {
    expect(tournamentName(new Date(2026, 11, 22).getTime())).toBe('Turnuva · 2 Ocak 2027')
    expect(tournamentName(new Date(2027, 0, 2, 22).getTime())).toBe('Turnuva · 2 Ocak 2027')
    expect(tournamentName(new Date(2027, 1, 6).getTime())).toBe('Turnuva · 6 Şubat 2027')
    const old = { id: 't', name: 'Turnuva · 22 Aralık 2026', createdAt: new Date(2026, 11, 22).getTime(), rounds: [] }
    const d = parseBackup(JSON.stringify({ ...defaultData(), tournament: old, archive: [old] }))
    expect(d.tournament!.name).toBe('Turnuva · 2 Ocak 2027')
    expect(d.archive[0].name).toBe(old.name)
  })

  it('v1 → v2: havuz ayarları, eklenen takımlar ve çekilmiş maçlar korunur', () => {
    const snap = { id: 'arsenal', name: 'Arsenal', rating: 84 }
    const match = {
      id: 'm1', order: 0, sideA: ['kenan', 'faruk'], sideB: ['berkay', 'eray'], sitter: 'hasan',
      teamA: snap, teamB: { id: 'silinmis', name: 'Silinmiş' }, winner: 'A', stakeAtResult: 200, playedAt: 5,
    }
    const v1 = {
      ...defaultData(),
      version: 1,
      savedAt: 10,
      teams: [
        { id: 'arsenal', name: 'Arsenal', rating: 84, active: false },
        { id: 'trabzonspor', name: 'Trabzonspor', active: true },
        { id: 'juventus', name: 'Juventus', rating: 90, active: true },
        { id: 'goztepe', name: 'Göztepe', active: true, custom: true },
        { id: 'mahalle', name: 'Mahalle', rating: 50, active: true, custom: true },
      ],
      tournament: { id: 't', name: 'T', createdAt: 1, rounds: [{ id: 'r', index: 0, createdAt: 1, sitterOrder: [], matches: [match] }] },
    }
    const d: AppData = parseBackup(JSON.stringify(v1))
    expect(d.version).toBe(2)
    expect(d.tournament!.rounds[0].matches[0]).toEqual(match)
    const by = new Map(resolveTeams(d.teams).map((t) => [t.id, t]))
    expect(by.get('arsenal')).toMatchObject({ active: false, rating: 84 })
    expect(by.get('trabzonspor')).toMatchObject({ active: true, rating: 77 })
    expect(by.get('juventus')).toMatchObject({ active: true, rating: 90 })
    expect(by.get('goztepe')).toMatchObject({ active: true, rating: 68, league: 'super-lig' })
    expect(by.get('mahalle')).toMatchObject({ active: true, rating: 50, league: null, custom: true })
    expect(activeTeams(d.teams)).toHaveLength(4)
  })
})
