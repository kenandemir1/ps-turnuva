import { registerSW } from 'virtual:pwa-register'

const CHECK_MS = 30 * 60_000

/**
 * Yeni sürüm inince sayfa kendiliğinden yenilenir (autoUpdate); veri her değişiklikte
 * kaydedildiği için kayıp olmaz. Açık kalan uygulama da öne gelince ve yarım saatte bir bakar.
 */
export function startAutoUpdate() {
  registerSW({
    immediate: true,
    onRegisteredSW: (_url, reg) => {
      if (!reg) return
      const check = () => void reg.update().catch(() => {}) // internet yoksa sonra bakar
      setInterval(check, CHECK_MS)
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
    },
  })
}
