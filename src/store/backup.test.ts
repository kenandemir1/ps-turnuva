import 'fake-indexeddb/auto'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { createStore, entries, get, set } from 'idb-keyval'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppData } from '../types'

/** Her test temiz IndexedDB + localStorage ve sıfırdan yüklenmiş modüllerle başlar. */
class FakeStorage {
  map = new Map<string, string>()
  quota = Infinity
  getItem = (k: string) => this.map.get(k) ?? null
  removeItem = (k: string) => void this.map.delete(k)
  setItem = (k: string, v: string) => {
    let total = v.length
    for (const [key, val] of this.map) if (key !== k) total += val.length
    if (total > this.quota) throw new Error('QuotaExceededError')
    this.map.set(k, v)
  }
}

let ls: FakeStorage
let stops: Array<() => void> = []

/** Uygulamayı (yeniden) açar: bellek sıfır, disk aynı. */
async function open() {
  vi.resetModules()
  const { useStore } = await import('./useStore')
  const snaps = await import('./snapshots')
  const auto = await import('./autoBackup')
  const persist = await import('./persist')
  await useStore.getState().hydrate()
  return { st: useStore.getState, setState: useStore.setState, snaps, auto, persist }
}
/** vi.waitFor sahte saati ilerletiyor; bu gerçek zamanda bekler */
async function until(check: () => unknown) {
  for (let i = 0; ; i++) {
    try {
      return await check()
    } catch (e) {
      if (i > 200) throw e
      await new Promise((r) => setTimeout(r, 5))
    }
  }
}
const mainDb = () => createStore('keyval-store', 'keyval')
const snapDb = () => createStore('ps-turnuva-yedek', 'snapshots')
/** Ana kayıt kuyruğunun boşalmasını bekler */
const flush = (a: Awaited<ReturnType<typeof open>>) => a.persist.savePersisted(a.st().data, a.st().history)
const matchesOf = (d: AppData) => d.tournament!.rounds.flatMap((r) => r.matches)

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  ls = new FakeStorage()
  vi.stubGlobal('localStorage', ls)
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('window', new EventTarget())
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  stops.forEach((s) => s())
  stops = []
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('otomatik yedek', () => {
  it('10 saniyede bir çalışır; değişiklik varsa yazar, yoksa tekrarlamaz', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    const a = await open()
    const count = async () => (await a.snaps.listSnapshots()).length
    const okAt = () => a.auto.useBackupStatus.getState().okAt
    stops.push(a.auto.startAutoBackup())
    a.st().startTournament(200)

    vi.advanceTimersByTime(9_999)
    expect(await count()).toBe(0)
    vi.advanceTimersByTime(1)
    await until(async () => expect(await count()).toBe(1))
    await until(() => expect(okAt()).toBe(Date.now()))

    vi.advanceTimersByTime(10_000)
    await until(() => expect(okAt()).toBe(Date.now()))
    expect(await count()).toBe(1)

    a.st().setStake(300)
    vi.advanceTimersByTime(10_000)
    await until(async () => expect(await count()).toBe(2))
    expect(JSON.parse((await a.snaps.listSnapshots())[0].json)).toEqual(a.st().data)
  })

  it('arka plana geçerken 10 saniyeyi beklemez, durdurulunca çalışmaz', async () => {
    const a = await open()
    const stop = a.auto.startAutoBackup()
    a.st().startTournament(200)
    document.dispatchEvent(new Event('visibilitychange'))
    await until(async () => expect(await a.snaps.listSnapshots()).toHaveLength(1))
    stop()
    a.st().setStake(5)
    window.dispatchEvent(new Event('pagehide'))
    await new Promise((r) => setTimeout(r, 30))
    expect(await a.snaps.listSnapshots()).toHaveLength(1)
  })

  it('yükleme bitmeden ve hiç dokunulmamış veriyle yedek almaz', async () => {
    const a = await open()
    await a.auto.backupNow()
    a.st().setStake(1)
    a.setState({ hydrated: false })
    await a.auto.backupNow()
    expect(await a.snaps.listSnapshots()).toHaveLength(0)
  })

  it('en yeni 200 yedeği tutar; aynı anda gelen istekler karışmaz, saat geri gitse de sıra bozulmaz', async () => {
    const a = await open()
    a.st().setStake(1)
    const base = a.st().data
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    await Promise.all(Array.from({ length: 205 }, (_, i) => a.snaps.takeSnapshot({ ...base, stake: i })))
    vi.spyOn(Date, 'now').mockReturnValue(500)
    await a.snaps.takeSnapshot({ ...base, stake: 999 })
    const list = await a.snaps.listSnapshots()
    expect(list).toHaveLength(200)
    expect(JSON.parse(list[0].json).stake).toBe(999)
    expect(JSON.parse(list[199].json).stake).toBe(6)
  })

  it('yazma hatası görünür olur, eski yedekler durur, düzelince kendi toparlar', async () => {
    const a = await open()
    a.st().setStake(1)
    await a.auto.backupNow()
    await flush(a)
    a.st().setStake(2)
    await flush(a)
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new Error('disk dolu')
    })
    await a.auto.backupNow()
    expect(a.auto.useBackupStatus.getState().error).toBe('disk dolu')
    expect(await a.snaps.listSnapshots()).toHaveLength(1)
    put.mockRestore()
    await a.auto.backupNow()
    expect(a.auto.useBackupStatus.getState().error).toBeNull()
    expect(await a.snaps.listSnapshots()).toHaveLength(2)
  })
})

describe('kurtarma', () => {
  async function played() {
    const a = await open()
    a.st().startTournament(200)
    const id = matchesOf(a.st().data)[0].id
    a.st().drawMatchTeams(id)
    a.st().setResult(id, 'B')
    await a.auto.backupNow()
    await flush(a)
    return { a, saved: structuredClone(a.st().data) }
  }

  it('normal kapat/aç: veri ve çekilen takımlar aynı (her kayıt tek başına da yeter)', async () => {
    const { saved } = await played()
    expect(await get('ps-turnuva:state', mainDb())).toEqual(saved)
    const mirror = new Map(ls.map)
    ls.map.clear()
    expect((await open()).st().data).toEqual(saved)
    ls.map = mirror
    await set('ps-turnuva:state', undefined, mainDb())
    expect((await open()).st().data).toEqual(saved)
  })

  it('ana kayıt tamamen silinse de son yedekten açılır', async () => {
    const { saved } = await played()
    ls.map.clear()
    await set('ps-turnuva:state', undefined, mainDb())
    await set('ps-turnuva:history', undefined, mainDb())
    expect((await open()).st().data).toEqual(saved)
  })

  it('ana kayıt bozuksa yedekten açılır', async () => {
    const { saved } = await played()
    ls.map.set('ps-turnuva:state', '{"app":"ps-turnuva","sav')
    await set('ps-turnuva:state', { app: 'ps-turnuva', savedAt: 9e15, players: 'x' }, mainDb())
    expect((await open()).st().data).toEqual(saved)
  })

  it('en yeni yedek bozuksa bir öncekine düşer', async () => {
    const { saved } = await played()
    ls.map.clear()
    await set('ps-turnuva:state', undefined, mainDb())
    await set(9e15, '{yarım', snapDb())
    expect((await open()).st().data).toEqual(saved)
  })

  it('yedek ana kayıttan eskiyse ana kayıt kazanır', async () => {
    const { a } = await played()
    a.st().setStake(777)
    await flush(a)
    expect((await entries(snapDb())).length).toBe(1)
    expect((await open()).st().data.stake).toBe(777)
  })

  it('hiç kayıt okunamazsa varsayılan açılır ama diske yazılmaz', async () => {
    await set('ps-turnuva:state', { bozuk: true }, mainDb())
    const a = await open()
    expect(a.st().hydrated).toBe(true)
    await new Promise((r) => setTimeout(r, 30))
    expect(await get('ps-turnuva:state', mainDb())).toEqual({ bozuk: true })
  })

  it('yedekten dönüş geri alınabilir', async () => {
    const { a } = await played()
    a.st().setStake(500)
    const { parseBackup } = await import('./schema')
    a.st().replaceAll(parseBackup((await a.snaps.listSnapshots())[0].json))
    expect(a.st().data.stake).toBe(200)
    a.st().undo()
    expect(a.st().data.stake).toBe(500)
  })

  it('localStorage dolarsa asıl veri yine yazılır, geçmiş kısalır', async () => {
    const a = await open()
    a.st().startTournament(200)
    ls.quota = JSON.stringify(a.st().data).length * 4
    for (let i = 1; i <= 20; i++) a.st().setStake(i)
    expect(JSON.parse(ls.getItem('ps-turnuva:state')!).stake).toBe(20)
    expect(JSON.parse(ls.getItem('ps-turnuva:history')!).at(-1).stake).toBe(19)
  })
})

describe('silme', () => {
  it('tüm veriler silinince yedekten geri gelmez', async () => {
    const a = await open()
    a.st().startTournament(200)
    await a.auto.backupNow()
    // Silme anında süren yedekleme ve kayıt da geri getirmemeli
    a.st().setStake(5)
    void a.auto.backupNow()
    await a.st().wipeAll()
    await a.auto.backupNow()
    expect(await a.snaps.listSnapshots()).toHaveLength(0)
    expect(ls.map.size).toBe(0)
    const b = await open()
    expect(b.st().data.savedAt).toBe(0)
    expect(b.st().data.tournament).toBeNull()
    expect(b.st().history).toHaveLength(0)
  })

  it('tek yedek ve arşivdeki turnuva silinir; arşiv geri alınabilir', async () => {
    const a = await open()
    a.st().startTournament(200)
    await a.auto.backupNow()
    a.st().finishTournament()
    await a.auto.backupNow()
    const [newest, old] = await a.snaps.listSnapshots()
    await a.snaps.deleteSnapshot(old.id)
    expect((await a.snaps.listSnapshots()).map((s) => s.id)).toEqual([newest.id])
    a.st().deleteArchived(a.st().data.archive[0].id)
    expect(a.st().data.archive).toHaveLength(0)
    a.st().undo()
    expect(a.st().data.archive).toHaveLength(1)
  })
})

describe('sıfırdan başlama', () => {
  it('kapatıp açınca eski turnuva yedekten geri gelmez, geri al ile döner', async () => {
    const a = await open()
    a.st().startTournament(200)
    await a.auto.backupNow()
    const { tournament } = a.st().data
    a.st().discardTournament()
    await flush(a)
    const b = await open()
    expect(b.st().data).toMatchObject({ tournament: null, archive: [] })
    b.st().undo()
    expect(b.st().data.tournament).toEqual(tournament)
  })
})

describe('sekmeler arası', () => {
  it('sadece daha yeni durumu alır, silme duyurusunu her zaman uygular', async () => {
    const a = await open()
    a.st().setStake(300)
    const cur = a.st().data
    a.st().adopt({ ...cur, stake: 1, savedAt: cur.savedAt - 1 }, [])
    expect(a.st().data.stake).toBe(300)
    a.st().adopt({ ...cur, stake: 400, savedAt: cur.savedAt + 1 }, [cur])
    expect(a.st().data.stake).toBe(400)
    expect(a.st().history).toHaveLength(1)
    a.st().adopt({ ...cur, savedAt: 0 }, [], true)
    expect(a.st().data.savedAt).toBe(0)
  })
})
