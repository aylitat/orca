// Same-name hints for the sources page: which sources hold a skill of the same name, and which of
// them the user's ticks let an agent load. Only data for a hint; priority between ticked sources is
// a separate follow-up.
import {
  isSkillSourceEnabled,
  type SkillDiscoveryResult,
  type SkillSourceId
} from '../../../shared/skills/discovery/skills'

export type SkillNameConflict = {
  name: string
  sources: { sourceId: SkillSourceId; rootPath: string; enabled: boolean }[]
  /** Ticked sources holding this name; a name held by two of them is ambiguous. */
  enabledCount: number
}

export function findSkillNameConflicts(
  result: Pick<SkillDiscoveryResult, 'skills' | 'sources'>,
  enabledSkillSources: readonly string[] | undefined
): SkillNameConflict[] {
  const sourceIdByPath = new Map(
    result.sources.flatMap((source) => (source.sourceId ? [[source.path, source.sourceId]] : []))
  )
  const byName = new Map<string, SkillNameConflict['sources']>()
  for (const skill of result.skills) {
    for (const rootPath of skill.rootPaths ?? [skill.rootPath]) {
      const sourceId = sourceIdByPath.get(rootPath)
      if (!sourceId) {
        continue
      }
      const held = byName.get(skill.name) ?? []
      if (!held.some((entry) => entry.sourceId === sourceId)) {
        held.push({
          sourceId,
          rootPath,
          enabled: isSkillSourceEnabled(sourceId, enabledSkillSources)
        })
      }
      byName.set(skill.name, held)
    }
  }
  return [...byName]
    .filter(([, sources]) => sources.length > 1)
    .map(([name, sources]) => ({
      name,
      sources,
      enabledCount: sources.filter((entry) => entry.enabled).length
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
