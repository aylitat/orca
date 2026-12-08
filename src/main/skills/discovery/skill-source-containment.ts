// Canonical containment: a skill belongs to a source only when its real path sits inside the
// source root's real path. Compared by path segments, never by string prefix, so `/a/skills-evil`
// is not inside `/a/skills`, and a link pointing out of the root is refused.
import { realpath } from 'node:fs/promises'
import { isAbsolute, relative, sep } from 'node:path'

/** True when `candidate` is `root` or below it, by path segments. Both must already be canonical. */
export function isPathWithin(root: string, candidate: string): boolean {
  const rel = relative(root, candidate)
  return rel === '' || (!isAbsolute(rel) && rel.split(sep)[0] !== '..')
}

/** The candidate's real path when it resolves inside the root's real path; null when either does
 *  not exist or the candidate escapes through a link. */
export async function realPathWithinRoot(root: string, candidate: string): Promise<string | null> {
  const [realRoot, realCandidate] = await Promise.all([
    realpath(root).catch(() => null),
    realpath(candidate).catch(() => null)
  ])
  if (realRoot === null || realCandidate === null) {
    return null
  }
  return isPathWithin(realRoot, realCandidate) ? realCandidate : null
}
