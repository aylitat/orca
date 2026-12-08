// Takes a bot's own skills back out of every agent's skills folder when the user unticks the
// "bot-own" source. Only links Orca made are removed: a symlink or junction that resolves inside
// the bot's own skills/ folder. The link itself is deleted, never what it points at, and a user's
// own folder or link to somewhere else stays.
import { lstat, readdir, realpath, rmdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { BOT_AGENT_SKILLS_FOLDERS, BOT_OWN_SKILLS_FOLDER } from '../../shared/bots/bot-package'
import { isPathWithin } from '../skills/discovery/skill-source-containment'

export async function removeOwnSkillLinks(realHome: string): Promise<string[]> {
  const ownRoot = await realpath(join(realHome, BOT_OWN_SKILLS_FOLDER)).catch(() => null)
  const removed: string[] = []
  if (ownRoot === null) {
    return removed
  }
  for (const folder of Object.values(BOT_AGENT_SKILLS_FOLDERS)) {
    const dir = join(realHome, ...folder.split('/'))
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      const path = join(dir, entry.name)
      const stat = await lstat(path).catch(() => null)
      if (!stat?.isSymbolicLink()) {
        continue
      }
      const target = await realpath(path).catch(() => null)
      if (target !== null && target !== ownRoot && isPathWithin(ownRoot, target)) {
        // unlink removes a symlink or junction itself; it never follows into the target.
        await unlink(path).catch(() => rmLinkFallback(path))
        removed.push(path)
      }
    }
  }
  return removed
}

/** Windows junctions refuse unlink on some Node versions; rmdir removes only the junction. */
async function rmLinkFallback(path: string): Promise<void> {
  await rmdir(path).catch(() => {})
}
