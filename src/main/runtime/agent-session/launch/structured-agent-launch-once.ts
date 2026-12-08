/** The first call's arguments decide. */
export function once<A extends unknown[], T>(read: (...args: A) => T): (...args: A) => T {
  let result: { value: T } | null = null
  return (...args) => (result ??= { value: read(...args) }).value
}
