import { describe, expect, it, vi } from 'vitest'
import type { AcpLaunchSpec } from './acp-launch-contract'
import { loadAcpSkillRoots } from './acp-structured-launch-skill-roots'

const visuals = { skillsRoot: '/v/skills', pluginDir: '/v' }
const linked = { skillsRoot: '/l/skills', pluginDir: '/l', linksOut: true }

async function loadedWith(enabled: readonly string[] | undefined) {
  const skillRoots = vi.fn(async ({ roots }: { roots: readonly unknown[] }) => ({
    loaded: [...roots]
  }))
  const spec = { agent: 'copilot', skillRoots } as unknown as AcpLaunchSpec
  await loadAcpSkillRoots(
    spec,
    {},
    {
      sessionId: 's',
      roots: [visuals, linked],
      visualsRoot: visuals,
      version: null,
      env: {},
      envToDelete: [],
      inherited: {},
      ...(enabled ? { enabledSkillSources: enabled } : {})
    }
  )
  return skillRoots.mock.calls[0]?.[0].roots ?? null
}

describe('ACP skillRoots by ticked source', () => {
  it('passes only roots whose source is ticked', async () => {
    expect(await loadedWith([])).toBeNull()
    expect(await loadedWith(['bot-linked'])).toEqual([linked])
    expect(await loadedWith(['orca-bundled'])).toEqual([visuals])
    expect(await loadedWith(undefined)).toEqual([visuals, linked])
  })
})
