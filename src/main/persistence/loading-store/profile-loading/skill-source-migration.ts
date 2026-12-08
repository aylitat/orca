// Default C for skill sources: a new or upgrading profile ticks only Orca's and the bot's own
// sources. An upgrading profile (settings saved, no choice recorded yet) also keeps a snapshot of
// what the old Orca could read, so one click restores it. A saved choice is never overwritten.
import type { SkillSourceSettings } from '../../../../shared/settings/skill-source-settings'
import { normalizeEnabledSkillSources } from '../../../../shared/skills/discovery/skills'
import { legacyUsableSkillSources } from '../../../skills/discovery/skill-source-list'

export function migrateSkillSourceSettings(
  stored: SkillSourceSettings | undefined,
  legacySources: () => SkillSourceSettings['enabledSkillSources'] = legacyUsableSkillSources
): Required<Pick<SkillSourceSettings, 'enabledSkillSources'>> & SkillSourceSettings {
  const enabledSkillSources = normalizeEnabledSkillSources(stored?.enabledSkillSources)
  if (stored?.legacySkillSourcesSnapshot !== undefined) {
    return {
      enabledSkillSources,
      legacySkillSourcesSnapshot: normalizeEnabledSkillSources(stored.legacySkillSourcesSnapshot)
    }
  }
  const upgrading = stored !== undefined && stored.enabledSkillSources === undefined
  return upgrading
    ? { enabledSkillSources, legacySkillSourcesSnapshot: legacySources() }
    : { enabledSkillSources }
}
