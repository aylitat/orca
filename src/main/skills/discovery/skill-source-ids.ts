// Which stable source id each scan root belongs to. Ids come from the root's own provider owner,
// never from its display label or path, so relocating a folder keeps the user's choice.
import type { SkillSourceId } from '../../../shared/skills/discovery/skills'
import type { SkillScanRoot } from './skill-discovery-sources'

const SAFE = /^[A-Za-z0-9._-]+$/

/** The source id of a scan root, or undefined for a root with none (which stays disabled). */
export function skillSourceIdForRoot(root: SkillScanRoot): SkillSourceId | undefined {
  if (root.sourceId) {
    return root.sourceId
  }
  const { id, owner } = root
  if (id.startsWith('linked-')) {
    return 'bot-linked'
  }
  if (id.startsWith('claude-plugin-')) {
    return 'plugin:claude'
  }
  if (id.startsWith('antigravity-plugin-')) {
    return 'plugin:antigravity'
  }
  if (id === 'codex-plugin-cache') {
    return 'plugin:codex'
  }
  if (id === 'home-agents') {
    return 'shared-agents:home'
  }
  if (id.startsWith('repo-agents-')) {
    return 'shared-agents:repo'
  }
  if (owner === null || !SAFE.test(owner)) {
    return undefined
  }
  if (id.startsWith('home-')) {
    return `provider:${owner}:home`
  }
  return id.startsWith('repo-') ? `provider:${owner}:repo` : undefined
}

export function withSkillSourceId(root: SkillScanRoot): SkillScanRoot {
  const sourceId = skillSourceIdForRoot(root)
  return sourceId ? { ...root, sourceId } : root
}
