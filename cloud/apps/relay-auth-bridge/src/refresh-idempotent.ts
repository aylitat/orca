import type { AuthCenterTokens } from './auth-center.js'
import { authCenterRefresh } from './auth-center.js'

// auth_center 的 refresh_token 是一次性轮换：同一个 token 并发/重复换 token 时，
// 第二次必然 401 invalid_refresh_token，桌面端据此清空 session → relay context 变 null →
// host control 被掐断且不重连。用一个进程内的短 TTL 缓存让 refresh 幂等：
// 同一个 token 在宽限窗口内重复请求，返回第一次轮换出的同一组 token。
type Cached = { tokens: AuthCenterTokens; at: number }
const cache = new Map<string, Cached>()
const GRACE_MS = 60_000
const MAX_ENTRIES = 512

// 对同一个 refresh token 做幂等轮换；命中宽限缓存直接返回上次结果。
export async function idempotentRefresh(
  refresh: (token: string) => Promise<AuthCenterTokens>,
  token: string
): Promise<AuthCenterTokens> {
  const now = Date.now()
  const hit = cache.get(token)
  if (hit && now - hit.at < GRACE_MS) {
    return hit.tokens
  }
  const tokens = await refresh(token)
  cache.set(token, { tokens, at: now })
  // 轮换出的新 token 也登记一次，避免客户端用新 token 再触发时与首次并发。
  cache.set(tokens.refreshToken, { tokens, at: now })
  if (cache.size > MAX_ENTRIES) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at)[0]
    if (oldest) cache.delete(oldest[0])
  }
  return tokens
}
