import { describe, expect, it } from 'vitest'
import { legacyUsableSkillSources, listSkillSources } from './skill-source-list'

describe('skill source list', () => {
  it('lists Orca and bot sources first, enabled by default, and others off', async () => {
    const list = await listSkillSources(undefined, 'C:/nonexistent-home')
    expect(list.slice(0, 3).map((entry) => [entry.id, entry.enabled])).toEqual([
      ['orca-bundled', true],
      ['bot-own', true],
      ['bot-linked', true]
    ])
    const others = list.slice(3)
    expect(others.length).toBeGreaterThan(0)
    expect(others.every((entry) => !entry.enabled)).toBe(true)
    expect(others.every((entry) => entry.paths.length > 0 && !entry.exists)).toBe(true)
    expect(new Set(list.map((entry) => entry.id)).size).toBe(list.length)
  })

  it('follows the saved selection and ignores unknown ids', async () => {
    const all = await listSkillSources(undefined, 'C:/nonexistent-home')
    const pick = all[3]!.id
    const list = await listSkillSources([pick, 'nonsense'], 'C:/nonexistent-home')
    expect(list.filter((entry) => entry.enabled).map((entry) => entry.id)).toEqual([pick])
  })

  it('the legacy set covers every listed source', async () => {
    const list = await listSkillSources(undefined, 'C:/nonexistent-home')
    expect(legacyUsableSkillSources('C:/nonexistent-home').sort()).toEqual(
      list.map((entry) => entry.id).sort()
    )
  })
})
