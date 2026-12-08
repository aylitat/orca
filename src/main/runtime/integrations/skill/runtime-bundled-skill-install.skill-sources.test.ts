import { beforeEach, describe, expect, it, vi } from 'vitest'

const autoUpdate = vi.hoisted(() => vi.fn(async () => ({ scope: 'global', skills: [] })))
vi.mock('../../../skills/bundled-skill-install/bundled-skill-installation', () => ({
  autoUpdateInstalledBundledSkills: autoUpdate,
  installBundledSkills: vi.fn(),
  previewBundledSkillInstall: vi.fn()
}))
vi.mock('../../../skills/bundled-skill-install/bundled-skill-local-host', () => ({
  localBundledSkillInput: vi.fn(() => ({}))
}))
vi.mock('../../../skills/install/skill-install-destinations', () => ({
  resolveSkillInstallDestination: vi.fn(async () => ({ scope: 'global' }))
}))
vi.mock('./runtime-skill-install-authority', () => ({ createSkillInstallAuthority: vi.fn() }))

import { autoUpdateLocalBundledSkills } from './runtime-bundled-skill-install'

function host(enabledSkillSources?: string[]) {
  return {
    getSettings: () => ({ enabledSkillSources }),
    getUserDataPath: () => 'u',
    skillTransactionRecovery: Promise.resolve()
  } as never
}

describe('silent bundled skill updates follow the orca-bundled source', () => {
  beforeEach(() => autoUpdate.mockClear())

  it('writes nothing into agent roots when orca-bundled is not ticked', async () => {
    const result = await autoUpdateLocalBundledSkills(host(['bot-own']), { names: ['x'] } as never)
    expect(result.skills).toEqual([])
    expect(autoUpdate).not.toHaveBeenCalled()
  })

  it('updates installed copies when orca-bundled is ticked', async () => {
    await autoUpdateLocalBundledSkills(host(['orca-bundled']), { names: ['x'] } as never)
    expect(autoUpdate).toHaveBeenCalledTimes(1)
  })
})
