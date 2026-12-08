// Brings a bot's linked-skills folder up to date for a launch, or empties it when the user has not
// ticked the bot-linked source.
import type { Bot } from '../../shared/bot-types'
import { botLinkedSkillsAllowed } from '../../shared/skills/discovery/skill-source-gate'
import { NO_LINKED_SKILLS } from '../native-chat/native-chat-skill-roots'
import {
  botLinkedSkillsFolder,
  linkedSkillProjects,
  unlinkLinkedSkills
} from './bot-skill-projects'
import {
  getBotProjectDisabledSkills,
  mergeBotEffectiveSkillRepoIds
} from './bot-project-runtime-env'

type SyncStore = Parameters<typeof mergeBotEffectiveSkillRepoIds>[1] &
  Parameters<typeof getBotProjectDisabledSkills>[1] & {
    getRepos: () => Parameters<typeof linkedSkillProjects>[1]
  }

export function createLinkedSkillsSync(deps: {
  store: () => SyncStore
  enabledSkillSources?: () => readonly string[] | undefined
}) {
  return async (bot: Bot) => {
    if (!botLinkedSkillsAllowed(deps.enabledSkillSources?.())) {
      await unlinkLinkedSkills(botLinkedSkillsFolder(bot.id))
      return { linked: NO_LINKED_SKILLS, ids: [] as string[], disabled: undefined }
    }
    const store = deps.store()
    const ids = mergeBotEffectiveSkillRepoIds(bot, store)
    const disabled = getBotProjectDisabledSkills(bot, store)
    const linked = await linkedSkillProjects(
      { ...bot, skillProjects: ids },
      store.getRepos(),
      botLinkedSkillsFolder(bot.id),
      disabled
    )
    return { linked, ids, disabled }
  }
}
