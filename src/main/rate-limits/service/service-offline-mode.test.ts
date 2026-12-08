import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fetchActiveClaudeRateLimits } from '../providers/claude/claude-active-usage-fetch'
import { fetchCodexRateLimits } from '../providers/codex/codex-fetcher'
import { fetchGrokRateLimits } from '../providers/grok/grok-fetcher'
import { RateLimitService } from './rate-limit-service'

vi.mock('../providers/claude/claude-active-usage-fetch', () => ({
  fetchActiveClaudeRateLimits: vi.fn()
}))
vi.mock('../providers/codex/codex-fetcher', () => ({ fetchCodexRateLimits: vi.fn() }))
vi.mock('../providers/grok/grok-fetcher', () => ({ fetchGrokRateLimits: vi.fn() }))

const original = process.env.ORCA_OFFLINE_MODE

beforeEach(() => {
  vi.useFakeTimers()
  delete process.env.ORCA_OFFLINE_MODE
})

afterEach(() => {
  vi.useRealTimers()
  if (original === undefined) {
    delete process.env.ORCA_OFFLINE_MODE
  } else {
    process.env.ORCA_OFFLINE_MODE = original
  }
})

// Local patch regression: offline mode must not send provider usage requests on its own.
it.each([{ fetchImmediately: true }, { fetchImmediately: false }])(
  'start(%o) and polling call no provider fetcher while offline',
  async (options) => {
    const service = new RateLimitService()
    service.start(options)
    service.setPollingInterval(60_000)
    await vi.advanceTimersByTimeAsync(10 * 60_000)
    service.stop()
    expect(fetchActiveClaudeRateLimits).not.toHaveBeenCalled()
    expect(fetchCodexRateLimits).not.toHaveBeenCalled()
    expect(fetchGrokRateLimits).not.toHaveBeenCalled()
  }
)
