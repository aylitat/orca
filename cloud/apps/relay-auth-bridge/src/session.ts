import type { AuthCenterTokens } from './auth-center.js'
import { bridgeCapabilities } from './capabilities.js'

export type SessionResponse = {
  accessToken: string
  refreshToken: string
  expiresAt: number
  cloud: {
    cloudProfileId: string
    userId: string
    email: string
    displayName: string | null
    activeOrgId: string | null
    activeOrgName: string | null
    linkedAt: number
  }
  organizations: unknown[]
  capabilities: { flags: Record<string, boolean>; refreshedAt: number }
}

// 把 auth_center 的 token 映射成桌面端 normalizeSessionResponse 要求的形态。
export function sessionResponse(
  tokens: AuthCenterTokens,
  userId: string,
  now: number = Date.now()
): SessionResponse {
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: tokens.expiresAt,
    cloud: {
      cloudProfileId: userId,
      userId,
      email: `${userId}@local`,
      displayName: null,
      activeOrgId: null,
      activeOrgName: null,
      linkedAt: now
    },
    organizations: [],
    capabilities: bridgeCapabilities(now)
  }
}
