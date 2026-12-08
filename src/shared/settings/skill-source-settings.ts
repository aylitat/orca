import type { SkillSourceId } from '../skills/discovery/skills'

/** The user's skill source choice. Missing values normalize to Orca and bot sources only. */
export type SkillSourceSettings = {
  /** Explicit allow-list of skill trust sources; anything not listed is not loaded. */
  enabledSkillSources?: SkillSourceId[]
  /** Upgrade-time snapshot used by the UI's restore legacy sources action. */
  legacySkillSourcesSnapshot?: SkillSourceId[]
}
