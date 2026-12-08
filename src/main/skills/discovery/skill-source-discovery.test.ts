import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findSkillNameConflicts } from './skill-source-conflicts'
import { discoverSkills } from './skill-native-discovery'

let dir: string
let home: string
let linked: string

async function writeSkill(root: string, name: string, description: string): Promise<void> {
  await mkdir(join(root, name), { recursive: true })
  await writeFile(
    join(root, name, 'SKILL.md'),
    `---\nname: ${name}\ndescription: ${description}\n---\n`
  )
}

async function found(enabled: readonly string[] | undefined) {
  const result = await discoverSkills({
    homeDir: home,
    cwd: dir,
    repos: [],
    includeCwd: false,
    linkedSkillsFolder: linked,
    refresh: true,
    ...(enabled ? { enabledSkillSources: enabled } : {})
  })
  return result.skills.map((skill) => `${skill.name}@${skill.rootPath}`)
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'skill-source-discovery-'))
  home = join(dir, 'home')
  linked = join(dir, 'linked')
  await writeSkill(join(home, '.claude', 'skills'), 'claude-only', 'c')
  await writeSkill(join(home, '.codex', 'skills'), 'codex-only', 'x')
  await writeSkill(join(home, '.agents', 'skills'), 'shared-one', 's')
  await writeSkill(join(linked, 'skills'), 'dup', 'from the bot link')
  await writeSkill(join(home, '.claude', 'skills'), 'dup', 'from the user home')
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('discovery honours the ticked sources', () => {
  it('lists only the ticked sources and nothing from unticked home folders', async () => {
    const names = (await found(['provider:claude:home'])).map((entry) => entry.split('@')[0])
    expect(names).toContain('claude-only')
    expect(names).not.toContain('codex-only')
    expect(names).not.toContain('shared-one')
  })

  it('lists nothing from any folder when no source is ticked', async () => {
    expect(await found([])).toEqual([])
  })

  it('an unticked home skill cannot stand in for a ticked bot-linked skill of the same name', async () => {
    const entries = await found(['bot-linked'])
    const dups = entries.filter((entry) => entry.startsWith('dup@'))
    expect(dups).toHaveLength(1)
    expect(dups[0]).toContain('linked')
  })

  it('keeps the choice for a folder that is gone and lists it again when it returns', async () => {
    const enabled = ['provider:codex:home']
    await rm(join(home, '.codex'), { recursive: true, force: true })
    expect(await found(enabled)).toEqual([])
    await writeSkill(join(home, '.codex', 'skills'), 'codex-only', 'back')
    expect((await found(enabled)).map((entry) => entry.split('@')[0])).toEqual(['codex-only'])
  })
})

describe('same-name hint data', () => {
  it('reports the sources sharing a name and which of them are ticked', async () => {
    const result = await discoverSkills({
      homeDir: home,
      cwd: dir,
      repos: [],
      includeCwd: false,
      linkedSkillsFolder: linked,
      refresh: true
    })
    const hints = findSkillNameConflicts(result, ['bot-linked'])
    const dup = hints.find((hint) => hint.name === 'dup')
    expect(dup?.enabledCount).toBe(1)
    expect(dup?.sources.map((entry) => [entry.sourceId, entry.enabled]).sort()).toEqual([
      ['bot-linked', true],
      ['provider:claude:home', false]
    ])
  })
})
