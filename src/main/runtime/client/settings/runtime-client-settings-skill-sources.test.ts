import { describe, expect, it, vi } from 'vitest'
import { getDefaultSettings } from '../../../../shared/orca-profiles/constants'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import type * as DiscoveryTarget from '../../../skills/discovery/skill-discovery-target'
import { RuntimeClientSettingsController } from './runtime-client-settings'

const clearCaches = vi.hoisted(() => vi.fn())
vi.mock('../../../skills/discovery/skill-discovery-target', async (importOriginal) => ({
  ...(await importOriginal<typeof DiscoveryTarget>()),
  clearSkillDiscoveryCaches: clearCaches
}))
vi.mock('../../../claude/agent-view/agent-view-service', () => ({
  getClaudeAgentViewService: () => ({ reconcile: vi.fn().mockResolvedValue(undefined) })
}))

function setup(initial: Partial<GlobalSettings> = {}) {
  let stored: GlobalSettings = { ...getDefaultSettings('/home/user'), ...initial }
  const store = {
    getSettings: () => stored,
    updateSettings: (updates: Partial<GlobalSettings>) => {
      stored = { ...stored, ...updates }
      return stored
    },
    runDurableMutation: <T>(mutate: () => { value: T }) => Promise.resolve(mutate().value)
  }
  return new RuntimeClientSettingsController(store)
}

describe('skill source settings through the client settings API', () => {
  it('reads the default three sources for a new profile and an empty restore snapshot', () => {
    const settings = setup().get()
    expect(settings.enabledSkillSources).toEqual(['orca-bundled', 'bot-own', 'bot-linked'])
    expect(settings.legacySkillSourcesSnapshot).toEqual([])
  })

  it('reads a stored list de-duplicated and without unknown ids', () => {
    const settings = setup({
      enabledSkillSources: ['bot-own', 'bot-own', 'nonsense', 'provider:claude:home'] as never
    }).get()
    expect(settings.enabledSkillSources).toEqual(['bot-own', 'provider:claude:home'])
  })

  it('restoring the legacy snapshot is one update of enabledSkillSources, and drops caches', async () => {
    const controller = setup({
      enabledSkillSources: ['orca-bundled'],
      legacySkillSourcesSnapshot: ['orca-bundled', 'shared-agents:home', 'provider:codex:home']
    })
    clearCaches.mockClear()
    const { legacySkillSourcesSnapshot } = controller.get()
    await controller.update({ enabledSkillSources: legacySkillSourcesSnapshot })
    expect(controller.get().enabledSkillSources).toEqual([
      'orca-bundled',
      'shared-agents:home',
      'provider:codex:home'
    ])
    expect(clearCaches).toHaveBeenCalledTimes(1)
  })

  it('does not drop caches for an update that leaves the sources alone', async () => {
    const controller = setup()
    clearCaches.mockClear()
    await controller.update({ botsEnabled: true })
    expect(clearCaches).not.toHaveBeenCalled()
  })
})
