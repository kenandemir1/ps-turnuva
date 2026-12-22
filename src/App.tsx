import { useEffect, useState } from 'react'
import { useStore } from './store/useStore'
import { useUi } from './store/ui'
import { loadPersisted, requestPersistentStorage } from './store/persist'
import { startAutoBackup } from './store/autoBackup'
import { startSync } from './store/sync'
import { keepScreenOn } from './lib/wakeLock'
import { Stars } from './components/common'
import { TopBar } from './components/TopBar'
import { Home } from './screens/Home'
import { Pool } from './screens/Pool'
import { Draw } from './screens/Draw'
import { Fixture } from './screens/Fixture'
import { MatchScreen } from './screens/MatchScreen'
import { Standings } from './screens/Standings'

export default function App() {
  const hydrated = useStore((s) => s.hydrated)
  const hydrate = useStore((s) => s.hydrate)
  const tournament = useStore((s) => s.data.tournament)
  const { screen, go } = useUi()
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    void hydrate().then(() => {
      const t = useStore.getState().data.tournament
      if (t) go('fixture', { roundIndex: t.rounds.length - 1 })
    })
    void requestPersistentStorage().then(setPersisted)
    return keepScreenOn()
  }, [hydrate, go])

  useEffect(() => startAutoBackup(), [])

  // Diğer sekmelerle eşitle; uyuyan sekme duyuruyu kaçırdıysa öne gelince diskten bak
  useEffect(() => {
    const { adopt } = useStore.getState()
    const stop = startSync(adopt)
    const onVisible = () => {
      if (document.visibilityState === 'visible')
        void loadPersisted().then(({ data, history }) => data && adopt(data, history))
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const askPersist = async () => {
    const ok = await requestPersistentStorage()
    setPersisted(ok)
    if (!ok)
      alert(
        'Tarayıcı izin vermedi. Uygulamayı yüklemek genelde yeterli olur: iPad\'de Paylaş → Ana Ekrana Ekle, PC\'de adres çubuğundaki yükle simgesi. İzin çıkana kadar ara sıra "Dosyaya kaydet"i kullan.',
      )
  }

  // Turnuva yoksa turnuva ekranlarına girilmesin (ör. geri al sonrası)
  useEffect(() => {
    if (hydrated && !tournament && ['fixture', 'match', 'standings', 'draw'].includes(screen)) go('home')
  }, [hydrated, tournament, screen, go])

  if (!hydrated) return <div className="h-full grid place-items-center text-white/50">Yükleniyor…</div>

  const fullBleed = screen === 'draw' || screen === 'match'
  return (
    <div className="safe h-full flex flex-col">
      <Stars />
      {!fullBleed && <TopBar persisted={persisted} onAskPersist={askPersist} />}
      <main className="flex-1 min-h-0 overflow-auto">
        {screen === 'home' && <Home />}
        {screen === 'pool' && <Pool />}
        {screen === 'draw' && <Draw />}
        {screen === 'fixture' && <Fixture />}
        {screen === 'match' && <MatchScreen />}
        {screen === 'standings' && <Standings />}
      </main>
    </div>
  )
}
