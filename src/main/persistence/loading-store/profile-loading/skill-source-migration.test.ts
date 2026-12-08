import { describe, expect, it } from 'vitest'
import { migrateSkillSourceSettings } from './skill-source-migration'

const DEFAULT = ['orca-bundled', 'bot-own', 'bot-linked']
const legacy = () => ['orca-bundled', 'bot-own', 'bot-linked', 'provider:claude:home'] as never

describe('skill source default C migration', () => {
  it('gives a fresh profile the three Orca/bot sources and no snapshot', () => {
    expect(migrateSkillSourceSettings(undefined, legacy)).toEqual({ enabledSkillSources: DEFAULT })
  })

  it('an upgrading profile gets the three sources and a snapshot of what it could read', () => {
    const result = migrateSkillSourceSettings({}, legacy)
    expect(result.enabledSkillSources).toEqual(DEFAULT)
    expect(result.legacySkillSourcesSnapshot).toContain('provider:claude:home')
  })

  it('keeps an explicit later choice, including an empty one, and its snapshot', () => {
    expect(
      migrateSkillSourceSettings(
        { enabledSkillSources: [], legacySkillSourcesSnapshot: ['provider:claude:home'] },
        legacy
      )
    ).toEqual({
      enabledSkillSources: [],
      legacySkillSourcesSnapshot: ['provider:claude:home']
    })
    expect(
      migrateSkillSourceSettings(
        { enabledSkillSources: ['provider:codex:repo', 'junk'] as never },
        legacy
      )
    ).toEqual({ enabledSkillSources: ['provider:codex:repo'] })
  })

  it('does not take a second snapshot once one exists', () => {
    const result = migrateSkillSourceSettings({ legacySkillSourcesSnapshot: ['bot-own'] }, legacy)
    expect(result.legacySkillSourcesSnapshot).toEqual(['bot-own'])
  })
})
