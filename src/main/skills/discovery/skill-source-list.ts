// The skill sources a settings page lists: one row per stable source id, with every folder behind
// it. Also the set of sources a pre-upgrade Orca could read, saved as the one-click restore.
import { access } from 'node:fs/promises'
import {
  isSkillSourceEnabled,
  normalizeEnabledSkillSources,
  type SkillSourceId,
  type SkillSourceKind
} from '../../../shared/skills/discovery/skills'
import { buildSkillDiscoverySources, type SkillScanRoot } from './skill-discovery-sources'
import { skillSourceIdForRoot } from './skill-source-ids'

export type SkillSourceListEntry = {
  id: SkillSourceId
  label: string
  /** Every folder the source reads; empty for sources Orca supplies itself. */
  paths: string[]
  type: SkillSourceKind | 'bot'
  /** True when at least one folder exists (Orca-supplied sources always exist). */
  exists: boolean
  enabled: boolean
}

const ORCA_SOURCES: readonly Omit<SkillSourceListEntry, 'enabled'>[] = [
  { id: 'orca-bundled', label: 'Orca bundled skills', paths: [], type: 'bundled', exists: true },
  { id: 'bot-own', label: "Bot's own skills", paths: [], type: 'bot', exists: true },
  { id: 'bot-linked', label: "Bot's linked project skills", paths: [], type: 'bot', exists: true }
]

const pathExists = (path: string): Promise<boolean> =>
  access(path).then(
    () => true,
    () => false
  )

/** The scan roots without a cwd or repos: only the stable per-user sources. */
function userRoots(homeDir?: string): SkillScanRoot[] {
  return buildSkillDiscoverySources({ ...(homeDir ? { homeDir } : {}), includeCwd: false })
}

export async function listSkillSources(
  enabledSkillSources: unknown,
  homeDir?: string
): Promise<SkillSourceListEntry[]> {
  const enabled = normalizeEnabledSkillSources(enabledSkillSources)
  const grouped = new Map<SkillSourceId, Omit<SkillSourceListEntry, 'enabled'>>()
  for (const root of userRoots(homeDir)) {
    const id = skillSourceIdForRoot(root)
    if (!id || ORCA_SOURCES.some((entry) => entry.id === id)) {
      continue
    }
    const found = await pathExists(root.path)
    const entry = grouped.get(id)
    if (entry) {
      entry.paths.push(root.path)
      entry.exists ||= found
    } else {
      grouped.set(id, {
        id,
        label: root.label,
        paths: [root.path],
        type: root.sourceKind,
        exists: found
      })
    }
  }
  return [...ORCA_SOURCES, ...grouped.values()].map((entry) => ({
    ...entry,
    enabled: isSkillSourceEnabled(entry.id, enabled)
  }))
}

/** What a pre-upgrade Orca could read: every source it knows about, ticked or not. */
export function legacyUsableSkillSources(homeDir?: string): SkillSourceId[] {
  const ids = new Set<SkillSourceId>(ORCA_SOURCES.map((entry) => entry.id))
  for (const root of userRoots(homeDir)) {
    const id = skillSourceIdForRoot(root)
    if (id) {
      ids.add(id)
    }
  }
  return [...ids]
}
