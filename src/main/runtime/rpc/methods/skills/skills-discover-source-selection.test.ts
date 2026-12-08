import { beforeEach, describe, expect, it, vi } from 'vitest'

const discover = vi.fn()
vi.mock('../../../../skills/discovery/skill-discovery-target', () => ({
  discoverSkillsOnTarget: (...args: unknown[]) => discover(...args)
}))
vi.mock('./skills-discovery-target', () => ({
  resolveDiscoveryTarget: async () => ({ kind: 'native-host' })
}))

import { SKILL_METHODS } from './skills'

const runtime = {
  listRepos: () => [],
  botLinkedSkillsFolderOfHome: () => null,
  resolveSkillDiscoveryProviderRoots: async () => undefined,
  requireStore: () => ({ getSettings: () => ({ enabledSkillSources: ['orca-bundled'] }) })
}

async function call(params: Record<string, unknown>): Promise<void> {
  const method = SKILL_METHODS.find((entry) => entry.name === 'skills.discover')!
  // The handler only reads these runtime members.
  await (method.handler as (p: unknown, c: unknown) => Promise<unknown>)(params, { runtime })
}

describe('skills.discover source selection', () => {
  beforeEach(() => {
    discover.mockReset()
    discover.mockResolvedValue({ skills: [] })
  })

  it('filters by the ticked sources when the caller asks for it', async () => {
    await call({ cwd: '/repo', honorSourceSelection: true })
    expect(discover.mock.calls[0]![2]).toMatchObject({ enabledSkillSources: ['orca-bundled'] })
  })

  it('stays unfiltered for install and management checks', async () => {
    await call({ cwd: '/repo' })
    expect(discover.mock.calls[0]![2]).not.toHaveProperty('enabledSkillSources')
  })
})
