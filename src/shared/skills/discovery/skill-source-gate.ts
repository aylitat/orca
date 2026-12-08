// Pure gates every injection point shares: a source the user has not ticked is dropped before it
// reaches an agent's launch arguments, roots or prompt text. Undefined means "caller did not say":
// the producer of the root (bot wiring) is the fail-closed layer, and each builder filters again
// only when it is told the allow-list.
import { isSkillSourceEnabled } from './skills'

/** Whether the bot's linked-project skills may be injected. */
export function botLinkedSkillsAllowed(enabled: readonly string[] | undefined): boolean {
  return enabled === undefined || isSkillSourceEnabled('bot-linked', enabled)
}

/** Whether the bot's own skills may be linked into agent folders. */
export function botOwnSkillsAllowed(enabled: readonly string[] | undefined): boolean {
  return enabled === undefined || isSkillSourceEnabled('bot-own', enabled)
}

/** Whether Orca's bundled skills (the visuals plugin) may be injected. */
export function orcaBundledSkillsAllowed(enabled: readonly string[] | undefined): boolean {
  return enabled === undefined || isSkillSourceEnabled('orca-bundled', enabled)
}

/** The value when its source is ticked, else the fallback. */
export function whenSourceEnabled<T, F>(allowed: boolean, value: T, fallback: F): T | F {
  return allowed ? value : fallback
}
