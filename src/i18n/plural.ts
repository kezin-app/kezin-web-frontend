/** Russian plural: 1 место, 2 места, 5 мест. */
export function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

/** English plural: 1 seat, 2 seats. */
export function pluralEn(n: number, one: string, other: string): string {
  return n === 1 ? one : other;
}
