import { lstat, mkdir, mkdtemp, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { linkBotOwnSkills } from './bot-own-skills'
import { unlinkLinkedSkills } from './bot-skill-projects'

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})
const kind = process.platform === 'win32' ? 'junction' : 'dir'
async function temp(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'skill-src-'))
  dirs.push(dir)
  return dir
}
const skillText = '---\nname: mine\ndescription: d\n---\nbody'

describe('bot-own source', () => {
  it('links own skills when ticked and removes only Orca links when unticked', async () => {
    const home = await temp()
    const outside = await temp()
    await mkdir(join(home, 'skills', 'mine'), { recursive: true })
    await writeFile(join(home, 'skills', 'mine', 'SKILL.md'), skillText)
    await mkdir(join(outside, 'theirs'), { recursive: true })
    await writeFile(join(outside, 'theirs', 'SKILL.md'), skillText)
    await linkBotOwnSkills(home)
    expect(await readdir(join(home, '.claude', 'skills'))).toContain('mine')
    // A user's own link to somewhere else in the same folder is not Orca's.
    await symlink(join(outside, 'theirs'), join(home, '.claude', 'skills', 'theirs'), kind)

    await linkBotOwnSkills(home, { disabled: true })
    await linkBotOwnSkills(home, { disabled: true })

    const left = await readdir(join(home, '.claude', 'skills'))
    expect(left).not.toContain('mine')
    expect(left).toContain('theirs')
    expect(await lstat(join(home, 'skills', 'mine', 'SKILL.md'))).toBeTruthy()
    expect(await lstat(join(outside, 'theirs', 'SKILL.md'))).toBeTruthy()
  })
})

describe('bot-linked source', () => {
  it('removes the linked folder links without touching the projects they pointed at', async () => {
    const folder = await temp()
    const project = await temp()
    await mkdir(join(project, 'one'), { recursive: true })
    await writeFile(join(project, 'one', 'SKILL.md'), skillText)
    await mkdir(join(folder, 'skills'), { recursive: true })
    await symlink(join(project, 'one'), join(folder, 'skills', 'one'), kind)

    await unlinkLinkedSkills(folder)

    expect(await readdir(join(folder, 'skills'))).toEqual([])
    expect(await lstat(join(project, 'one', 'SKILL.md'))).toBeTruthy()
  })
})
