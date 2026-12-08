import { basename } from 'node:path'
import type { DiscoveredSkill } from '../../../shared/skills/discovery/skills'
import { bundledSkillNames } from '../../../shared/skills/bundled/bundled-skill-names'

export type ScannedSkill = DiscoveredSkill & { canonicalSkillFilePath: string }

export function mergeScannedSkill(seen: Map<string, DiscoveredSkill>, skill: ScannedSkill): void {
  // Deduplicate canonical files but retain every contributing root for per-agent visibility.
  const existing = seen.get(skill.canonicalSkillFilePath)
  if (!existing) {
    const { canonicalSkillFilePath, ...publicSkill } = skill
    // Cached scan objects are shared; copy their arrays into each caller's result.
    seen.set(canonicalSkillFilePath, {
      ...publicSkill,
      providers: [...publicSkill.providers],
      rootPaths: [skill.rootPath]
    })
    return
  }
  if (existing.rootPaths && !existing.rootPaths.includes(skill.rootPath)) {
    existing.rootPaths.push(skill.rootPath)
  }
  if (
    basename(skill.directoryPath) === skill.name &&
    bundledSkillNames(existing.name).slice(1).includes(basename(existing.directoryPath))
  ) {
    existing.directoryPath = skill.directoryPath
    existing.skillFilePath = skill.skillFilePath
  }
  // Merge all provider tags for visibility, using a fresh array so cached roots and sibling skills stay unchanged.
  const mergedProviders = [...existing.providers]
  for (const provider of skill.providers) {
    if (!mergedProviders.includes(provider)) {
      mergedProviders.push(provider)
    }
  }
  existing.providers = mergedProviders
}
