import type { BridgeConfig } from './config.js'

export type AuthCenterTokens = { accessToken: string; refreshToken: string; expiresAt: number }

type TokenResponse = { access_token: string; refresh_token: string }

// 从 JWT payload 读取 exp（不验签；签名由 introspect 负责）。
export function decodeTokenExp(token: string): number {
  const parts = token.split('.')
  if (parts.length !== 3) return 0
  try {
    const payload = JSON.parse(Buffer.from(parts[1] ?? '', 'base64url').toString('utf8')) as {
      exp?: unknown
    }
    return typeof payload.exp === 'number' ? payload.exp : 0
  } catch {
    return 0
  }
}

// 统一封装 auth_center 的 POST 调用与超时。
async function postJson(
  config: BridgeConfig,
  path: string,
  body: unknown,
  extraHeaders: Record<string, string> = {}
): Promise<Response> {
  return await fetch(new URL(path, `${config.AUTH_CENTER_BASE_URL}/`), {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...extraHeaders },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(config.AUTH_CENTER_TIMEOUT_MS)
  })
}

function toTokens(body: TokenResponse): AuthCenterTokens {
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt: decodeTokenExp(body.access_token)
  }
}

// 账号密码登录：转发到 auth_center 的 account 策略。
export async function authCenterLogin(
  config: BridgeConfig,
  account: string,
  password: string
): Promise<AuthCenterTokens> {
  const response = await postJson(config, '/auth/login', {
    type: 'account',
    data: { account, password }
  })
  if (!response.ok) throw new Error(`auth_center_login_${response.status}`)
  return toTokens((await response.json()) as TokenResponse)
}

// 刷新令牌：auth_center 侧为一次性轮换，返回的 refresh_token 必须覆盖旧值。
export async function authCenterRefresh(
  config: BridgeConfig,
  refreshToken: string
): Promise<AuthCenterTokens> {
  const response = await postJson(config, '/auth/refresh', { refresh_token: refreshToken })
  if (!response.ok) throw new Error(`auth_center_refresh_${response.status}`)
  return toTokens((await response.json()) as TokenResponse)
}

// 内省 access token：确认 active 并取回 user_id，用于 relayToken 签发前的实时校验。
export async function authCenterIntrospect(
  config: BridgeConfig,
  token: string
): Promise<{ active: boolean; userId?: string }> {
  const response = await postJson(
    config,
    '/auth/introspect',
    { token },
    { authorization: `Service ${config.AUTH_CENTER_SERVICE_TOKEN}` }
  )
  if (!response.ok) return { active: false }
  const body = (await response.json()) as { active?: boolean; user_id?: string | null }
  return body.active === true && typeof body.user_id === 'string'
    ? { active: true, userId: body.user_id }
    : { active: false }
}

// 登出：转发 refresh_token，让 auth_center 清理刷新凭据。
export async function authCenterLogout(config: BridgeConfig, refreshToken: string): Promise<void> {
  const response = await postJson(config, '/auth/logout', { refresh_token: refreshToken })
  if (!response.ok) throw new Error(`auth_center_logout_${response.status}`)
}
