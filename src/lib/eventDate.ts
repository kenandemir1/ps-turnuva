/** Turnuva gecesi. Öncesinde açılan turnuvalar bu tarihi taşır, sonrasında günün tarihi kullanılır. */
export const EVENT_DATE = new Date(2027, 0, 2)

export function tournamentName(createdAt: number): string {
  const d = new Date(Math.max(createdAt, EVENT_DATE.getTime()))
  return `Turnuva · ${d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}`
}
