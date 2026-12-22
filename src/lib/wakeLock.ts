/** Gece boyu ekran kapanmasın. Desteklenmezse sessizce geçer. */
export function keepScreenOn(): () => void {
  let lock: WakeLockSentinel | null = null
  let stopped = false
  const acquire = async () => {
    if (stopped || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
    try {
      lock = await navigator.wakeLock.request('screen')
    } catch {
      /* izin yok / desteklenmiyor */
    }
  }
  const onVis = () => void acquire()
  document.addEventListener('visibilitychange', onVis)
  void acquire()
  return () => {
    stopped = true
    document.removeEventListener('visibilitychange', onVis)
    void lock?.release()
  }
}
