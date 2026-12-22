import { describe, expect, it, beforeEach } from 'vitest'
import { useStore } from './useStore'
import { parseBackup, BackupError, HISTORY_LIMIT } from './persist'
import { defaultData } from '../data/defaults'

describe('store', () => {
  beforeEach(async () => {
    useStore.setState({ hydrated: false, data: defaultData(), history: [] })
    await useStore.getState().hydrate()
  })

  it('varsayılan havuz 30 aktif takım, benzersiz id', () => {
    const { teams } = useStore.getState().data
    expect(teams.filter((t) => t.active)).toHaveLength(30)
    expect(new Set(teams.map((t) => t.id)).size).toBe(teams.length)
    expect(teams.find((t) => t.name === 'Beşiktaş')?.id).toBe('besiktas')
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

  it('takım ekleme: tekrar yok, 100 sınırı', () => {
    const s = useStore.getState()
    expect(s.addTeam('Göztepe')).toBe('goztepe')
    expect(useStore.getState().addTeam('göztepe')).toBeNull()
    while (useStore.getState().data.teams.length < 100) useStore.getState().addTeam('T' + Math.random())
    expect(useStore.getState().addTeam('Fazla')).toBeNull()
  })

  it('yedek doğrulama', () => {
    const d = defaultData()
    expect(parseBackup(JSON.stringify(d)).players).toHaveLength(5)
    expect(() => parseBackup('{}')).toThrow(BackupError)
    expect(() => parseBackup('xx')).toThrow(BackupError)
    expect(() => parseBackup(JSON.stringify({ ...d, version: 99 }))).toThrow(BackupError)
  })
})
