import { z } from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import type { AgentType } from '../../agent-status/contracts/agent-status-types'
import type { ProjectExecutionRuntimeResolution } from '../../execution-host/project-execution-runtime'

export type SkillProvider = 'codex' | 'claude' | 'agent-skills'

export type SkillSourceKind = 'home' | 'repo' | 'bundled' | 'plugin'

/** Stable trust-boundary identifiers persisted in user settings. */
export type SkillSourceId =
  | 'orca-bundled'
  | 'bot-own'
  | 'bot-linked'
  | `provider:${string}:home`
  | `provider:${string}:repo`
  | `shared-agents:${'home' | 'repo'}`
  | `plugin:${string}`

export const DEFAULT_ENABLED_SKILL_SOURCES: SkillSourceId[] = [
  'orca-bundled',
  'bot-own',
  'bot-linked'
]

export const isKnownSkillSourceId = (value: unknown): value is SkillSourceId =>
  typeof value === 'string' &&
  (value === 'orca-bundled' ||
    value === 'bot-own' ||
    value === 'bot-linked' ||
    /^provider:[A-Za-z0-9._-]+:(home|repo)$/.test(value) ||
    /^shared-agents:(home|repo)$/.test(value) ||
    /^plugin:[A-Za-z0-9._-]+$/.test(value))

export const normalizeEnabledSkillSources = (value: unknown): SkillSourceId[] => {
  if (!Array.isArray(value)) {
    return [...DEFAULT_ENABLED_SKILL_SOURCES]
  }
  return [...new Set(value.filter(isKnownSkillSourceId))]
}

export const isSkillSourceEnabled = (
  sourceId: string | undefined,
  enabled: readonly string[] | undefined
): boolean =>
  sourceId !== undefined &&
  normalizeEnabledSkillSources(enabled).includes(sourceId as SkillSourceId)

export type DiscoveredSkill = {
  id: string
  name: string
  /** Hash-verified bundled identity for an installation under a former name. */
  bundledName?: string
  description: string | null
  providers: SkillProvider[]
  sourceKind: SkillSourceKind
  sourceLabel: string
  /** Claude plugin namespace: Claude invokes the skill as `/<pluginName>:<folder>`. */
  pluginName?: string
  rootPath: string
  /** Retain co-owning roots during canonical-path dedup or symlinked skills lose agents. */
  rootPaths?: string[]
  directoryPath: string
  skillFilePath: string
  installed: boolean
  updatedAt: number | null
}

export type SkillDiscoverySource = {
  id: string
  label: string
  /** Stable persisted trust-source identifier. */
  sourceId?: SkillSourceId
  path: string
  sourceKind: SkillSourceKind
  /** Claude plugin namespace for the skills under this root. */
  pluginName?: string
  providers: SkillProvider[]
  /** Agent that owns this root; null is the explicit shared-skills scope. */
  owner: AgentType | null
  /** A relocated owner home is read only by its owner, and the default one only by agents that
   *  read the owner's folders; absent means both. */
  readers?: 'owner' | 'borrowers'
  exists: boolean
  /** Unavailable means unanswered, so skills are unknown rather than absent. */
  skippedReason?: 'missing' | 'remote-repo' | 'unavailable'
}

export type SkillDiscoveryResult = {
  skills: DiscoveredSkill[]
  sources: SkillDiscoverySource[]
  scannedAt: number
}

export type SkillDiscoveryTarget = {
  runtime?: 'host' | 'wsl'
  wslDistro?: string | null
  /** Workspace path whose local .agents/.claude skill roots should be scanned. */
  cwd?: string | null
  /** Let the owning runtime resolve projectRuntime when a remote client cannot supply it. */
  worktreeId?: string | null
  projectRuntime?: ProjectExecutionRuntimeResolution
  /** Bypass shared scans after known disk changes; old hosts ignore this and scan normally. */
  refresh?: boolean
  /** Optional inventory filter for callers that only need known installed skills. */
  names?: string[]
  sourceKinds?: SkillSourceKind[]
  /** Only the skills of the sources the user ticked; the chat skill menu sets it, install checks do not. */
  honorSourceSelection?: boolean
  /** Filter discovered skills to those visible to this native-chat agent (used with `compact`). */
  agent?: AgentType
  /** Opt into the bounded, deduplicated mobile composer wire shape (`skills.discover-compact.v1`). */
  compact?: boolean
  /** Revalidate a held compact snapshot; host answers `{ unchanged: true, snapshotId }` when equal. */
  afterSnapshotId?: string | null
}

const ResolvedProjectRuntimeSchema = lazyZodSchema(() =>
  z.object({
    status: z.literal('resolved'),
    runtime: z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('local-host'),
        hostPlatform: z.string(),
        projectId: z.string(),
        reason: z.literal('non-windows'),
        cacheKey: z.string()
      }),
      z.object({
        kind: z.literal('windows-host'),
        hostPlatform: z.literal('win32'),
        projectId: z.string(),
        reason: z.enum(['project-override', 'global-default', 'migration-fallback']),
        cacheKey: z.string()
      }),
      z.object({
        kind: z.literal('wsl'),
        hostPlatform: z.literal('wsl'),
        projectId: z.string(),
        distro: z.string(),
        reason: z.enum(['project-override', 'global-default']),
        cacheKey: z.string()
      })
    ])
  })
)

const RepairProjectRuntimeSchema = lazyZodSchema(() =>
  z.object({
    status: z.literal('repair-required'),
    repair: z.object({
      projectId: z.string(),
      preferredRuntime: z.object({ kind: z.literal('wsl'), distro: z.string().nullable() }),
      reason: z.enum(['wsl-unavailable', 'wsl-distro-required', 'wsl-distro-missing']),
      source: z.enum(['project-override', 'global-default']),
      cacheKey: z.string()
    })
  })
)

/** Both desktop IPC and runtime RPC parse the complete discovery target here. */
export const SkillDiscoveryTargetSchema: z.ZodType<SkillDiscoveryTarget> = lazyZodSchema(() =>
  z.object({
    runtime: z.enum(['host', 'wsl']).optional(),
    wslDistro: z.string().nullable().optional(),
    cwd: z.string().nullable().optional(),
    worktreeId: z.string().nullable().optional(),
    projectRuntime: z
      .discriminatedUnion('status', [ResolvedProjectRuntimeSchema, RepairProjectRuntimeSchema])
      .optional(),
    refresh: z.boolean().optional(),
    honorSourceSelection: z.boolean().optional(),
    names: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
    sourceKinds: z
      .array(z.enum(['home', 'repo', 'bundled', 'plugin']))
      .max(4)
      .optional(),
    agent: z.string().trim().min(1).max(128).optional(),
    compact: z.boolean().optional(),
    afterSnapshotId: z.string().min(1).max(128).nullable().optional()
  })
)

export type SkillFrontmatterSummary = {
  name: string | null
  description: string | null
}
