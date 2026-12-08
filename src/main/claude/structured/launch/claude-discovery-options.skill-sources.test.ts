import { describe, expect, it } from 'vitest'
import { claudeDiscoveryArgs, claudeDiscoveryOptions } from './claude-discovery-options'
import { codexSkillRoots } from '../../../codex/structured/launch/codex-structured-skill-roots'

const linkedRoot = {
  skillsRoot: '/u/linked/skills',
  pluginDir: '/u/linked',
  linksOut: true as const
}
const visuals = { pluginDir: '/app/visuals', scratchDirectory: '/scratch' }

describe('skill sources in Claude launch options', () => {
  it('omits the linked folder and bundled plugin when their sources are unticked', () => {
    const options = claudeDiscoveryOptions({
      configuredArgs: [],
      linkedRoot,
      visuals,
      enabledSkillSources: ['bot-own']
    })
    const args = claudeDiscoveryArgs(options)
    expect(args).not.toContain('/u/linked')
    expect(args).not.toContain('--plugin-dir')
    expect(options.additionalDirectories).toEqual(['/scratch'])
  })

  it('keeps them when ticked, and when the caller gives no allow-list', () => {
    for (const enabled of [['bot-linked', 'orca-bundled'], undefined]) {
      const args = claudeDiscoveryArgs(
        claudeDiscoveryOptions({
          configuredArgs: [],
          linkedRoot,
          visuals,
          ...(enabled ? { enabledSkillSources: enabled } : {})
        })
      )
      expect(args).toContain('/u/linked')
      expect(args).toContain('/app/visuals')
    }
  })
})

describe('skill sources in Codex extraRoots', () => {
  it('filters roots by their sources', () => {
    const base = { visualsSkillsRoot: '/v', linkedSkillsRoot: '/l' }
    expect(codexSkillRoots({ ...base, enabledSkillSources: [] })).toEqual([])
    expect(codexSkillRoots({ ...base, enabledSkillSources: ['bot-linked'] })).toEqual(['/l'])
    expect(codexSkillRoots({ ...base, enabledSkillSources: ['orca-bundled'] })).toEqual(['/v'])
    expect(codexSkillRoots(base)).toEqual(['/v', '/l'])
  })
})
