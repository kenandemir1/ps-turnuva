/** [0,1) arası rastgele sayı üreten fonksiyon. Testlerde sabitlenebilir. */
export type Rng = () => number

export const cryptoRng: Rng = () => {
  const a = new Uint32Array(1)
  crypto.getRandomValues(a)
  return a[0] / 2 ** 32
}

export const randInt = (n: number, rng: Rng) => Math.floor(rng() * n)

export function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1, rng)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Tekrar üretilebilir rng (testler için) */
export function seeded(seed: number): Rng {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

export const uid = () =>
  Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36)
