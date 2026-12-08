import { describe, expect, it } from 'vitest'
import { agentSessionAccountHome } from '../../../../shared/agent-session/lifecycle/accounts/agent-session-account-home'
import { agentSessionRecordFixture } from '../../../../shared/agent-session/lifecycle/records/agent-session-record.test-fixture'
import { CODEX_STRUCTURED_AGENT } from '../../../codex/structured/launch/codex-structured-agent-definition'
import type { LinkedSkills } from '../../../native-chat/native-chat-skill-roots'
import type { NativeChatVisualsLaunch } from '../../../native-chat/conversation-files/native-chat-visuals-delivery'
import { composeStructuredLaunchRead } from './structured-agent-launch-composition'

const record = {
  ...agentSessionRecordFixture(),
  provider: 'codex',
  providerHandleChain: [],
  accountHome: agentSessionAccountHome(CODEX_STRUCTURED_AGENT, '/acct')
}
const identity = {
  sessionId: record.sessionId,
  workspaceId: record.location.workspaceId,
  hostId: record.location.executionHostId,
  agent: 'codex',
  providerHandle: null
}
const linked: LinkedSkills = {
  root: { skillsRoot: '/l/skills', pluginDir: '/l', linksOut: true },
  projects: [
    { name: 'p', repoPath: '/p', skills: [{ name: 's', description: 'd', skillFile: '/p/s' }] }
  ]
}
// A visuals delivery is opaque to the gate; only presence matters.
const visuals = {
  skill: { skillsRoot: '/v/skills', pluginDir: '/v' }
} as unknown as NativeChatVisualsLaunch

async function seen(enabled: readonly string[] | undefined) {
  const read = composeStructuredLaunchRead(
    CODEX_STRUCTURED_AGENT,
    {
      store: {
        selectWritableRecord: () => ({ kind: 'writable', record }),
        requireWritableRecord: () => record,
        pinLaunchDirectory: async () => {}
      },
      resolveWorkspacePath: async () => '/repo',
      resolveBaseEnvironment: async () => ({}),
      resolveAgentEnvironment: async () => ({}),
      resolveLinkedSkills: async () => linked,
      prepareVisuals: async () => visuals,
      ...(enabled ? { resolveEnabledSkillSources: () => enabled } : {})
    } as never,
    async (basis) => ({
      launch: { linked: await basis.linkedSkills(), visuals: await basis.visuals() } as never,
      env: {},
      inheritedEnvToDelete: []
    })
  )
  return (await read(identity as never)) as unknown as {
    linked: LinkedSkills
    visuals: unknown
  }
}

describe('every agent launch reads skills through the ticked sources', () => {
  it('drops the linked folder and bundled visuals when unticked', async () => {
    const result = await seen(['bot-own'])
    expect(result.linked.root).toBeNull()
    expect(result.linked.projects).toEqual([])
    expect(result.visuals).toBeNull()
  })

  it('keeps each when its own source is ticked, and when no allow-list is given', async () => {
    expect((await seen(['bot-linked'])).linked.root).not.toBeNull()
    expect((await seen(['bot-linked'])).visuals).toBeNull()
    expect((await seen(['orca-bundled'])).visuals).not.toBeNull()
    expect((await seen(undefined)).linked.root).not.toBeNull()
  })
})
