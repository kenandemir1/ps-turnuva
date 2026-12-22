/** iPadOS'ta IndexedDB bazen hiç cevap vermeyebiliyor; kuyruk sonsuza dek takılmasın. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Kayıt alanı cevap vermiyor')), ms)
  })
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer))
}
