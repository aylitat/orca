// The one place a launch's skill inputs meet the user's ticked sources: the bot's linked folder and
// Orca's bundled visuals skill reach an agent only through these two sources, so a source the user
// has not ticked is dropped here for every agent (Claude, Codex, ACP, Pi) at once.
import {
  botLinkedSkillsAllowed,
  botOwnSkillsAllowed,
  orcaBundledSkillsAllowed
} from '../../../../shared/skills/discovery/skill-source-gate'
import { NO_LINKED_SKILLS } from '../../../native-chat/native-chat-skill-roots'
import type { StructuredAgentLaunchSources } from './structured-agent-launch-composition'

export function gatedSkillSources(
  sources: StructuredAgentLaunchSources
): StructuredAgentLaunchSources {
  const enabled = sources.resolveEnabledSkillSources
  if (!enabled) {
    return sources
  }
  const { prepareVisuals, resolveLinkedSkills, resolveOwnSkills } = sources
  return {
    ...sources,
    ...(prepareVisuals
      ? {
          prepareVisuals: async (sessionId) =>
            orcaBundledSkillsAllowed(enabled()) ? prepareVisuals(sessionId) : null
        }
      : {}),
    ...(resolveLinkedSkills
      ? {
          resolveLinkedSkills: async (record) =>
            botLinkedSkillsAllowed(enabled()) ? resolveLinkedSkills(record) : NO_LINKED_SKILLS
        }
      : {}),
    ...(resolveOwnSkills
      ? {
          resolveOwnSkills: async (record) =>
            botOwnSkillsAllowed(enabled()) ? resolveOwnSkills(record) : []
        }
      : {})
  }
}
