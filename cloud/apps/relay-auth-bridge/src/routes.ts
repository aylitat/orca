import { createHash, type KeyObject } from 'node:crypto'
import { Hono, type Context } from 'hono'
import {
  authCenterIntrospect,
  authCenterLogin,
  authCenterLogout,
  authCenterRefresh,
  decodeTokenExp,
  type AuthCenterTokens
} from './auth-center.js'
import { renderAuthorizePage } from './authorize-page.js'
import { bridgeCapabilities } from './capabilities.js'
import type { BridgeConfig } from './config.js'
import type { CodeStore } from './code-store.js'
import { b64url } from './keys.js'
import { idempotentRefresh } from './refresh-idempotent.js'
import { deriveRelayHostId, issueRelayToken } from './relay-token.js'
import { sessionResponse } from './session.js'

type JsonBody = Record<string, unknown>

export type BridgeDependencies = {
  config: BridgeConfig
  jwks: { keys: Record<string, string>[] }
  privateKey: KeyObject
  codes: CodeStore
}

function fail(c: Context, status: 400 | 401 | 502, error: string) {
  return c.json({ error }, status)
}

// 读取 JSON body，非对象一律视为空对象。
async function jsonBody(c: Context): Promise<JsonBody> {
  try {
    const value = await c.req.json()
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as JsonBody)
      : {}
  } catch {
    return {}
  }
}

// 表单字段只接受字符串，避免 File 混入。
function formValue(form: Record<string, string | File>, key: string): string {
  const value = form[key]
  return typeof value === 'string' ? value : ''
}

// 从刚签发的 access token 读取 sub，作为 auth_center 用户 ID。
function decodeTokenSub(token: string): string | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const payload = JSON.parse(Buffer.from(parts[1] ?? '', 'base64url').toString('utf8')) as {
      sub?: unknown
    }
    return typeof payload.sub === 'string' && payload.sub ? payload.sub : null
  } catch {
    return null
  }
}

// 把 bridge 签发的 code 写进桌面端期望的 callback URL。
function callbackUrl(redirectUri: string, code: string, state: string): string | null {
  try {
    const url = new URL(redirectUri)
    url.searchParams.set('code', code)
    url.searchParams.set('state', state)
    return url.toString()
  } catch {
    return null
  }
}

// 创建对外 Hono 应用：所有 /v1/desktop/auth/* 路由都在此注册。
export function createBridgeApp(deps: BridgeDependencies): Hono {
  const { config, jwks, privateKey, codes } = deps
  const app = new Hono()

  app.get('/health', (c) => c.json({ status: 'ok' }))

  app.get('/.well-known/jwks.json', (c) => c.json(jwks))

  // 授权页：保留 PKCE 参数，两种登录方式都产出一次性 code。
  app.get('/v1/desktop/auth/authorize', (c) => {
    const state = c.req.query('state') ?? ''
    const nonce = c.req.query('nonce') ?? ''
    const challenge = c.req.query('code_challenge') ?? ''
    const redirectUri = c.req.query('redirect_uri') ?? ''
    if (!state || !nonce || !challenge || !redirectUri) {
      return fail(c, 400, 'missing_authorize_params')
    }
    return c.html(
      renderAuthorizePage({
        clientId: c.req.query('client_id') ?? '',
        redirectUri,
        state,
        nonce,
        challenge,
        localProfileId: c.req.query('local_profile_id') ?? ''
      })
    )
  })

  // 账号密码提交：转发 auth_center /auth/login，成功后签发 PKCE code。
  app.post('/v1/desktop/auth/authorize/password', async (c) => {
    const form = await c.req.parseBody()
    const account = formValue(form, 'account')
    const password = formValue(form, 'password')
    if (!account || !password) return fail(c, 400, 'missing_credentials')
    let tokens: AuthCenterTokens
    try {
      tokens = await authCenterLogin(config, account, password)
    } catch {
      return fail(c, 401, 'invalid_credentials')
    }
    const userId = decodeTokenSub(tokens.accessToken)
    if (!userId) return fail(c, 502, 'invalid_auth_center_token')
    const code = codes.issue({
      userId,
      tokens,
      challenge: formValue(form, 'code_challenge'),
      state: formValue(form, 'state'),
      nonce: formValue(form, 'nonce')
    })
    const target = callbackUrl(formValue(form, 'redirect_uri'), code, formValue(form, 'state'))
    return target ? c.redirect(target) : fail(c, 400, 'invalid_redirect_uri')
  })

  // 授权码/凭据提交：JWT 走 introspect，其余按 refresh token 处理。
  app.post('/v1/desktop/auth/authorize/code', async (c) => {
    const form = await c.req.parseBody()
    const credential = formValue(form, 'credential')
    if (!credential) return fail(c, 400, 'missing_credential')
    let tokens: AuthCenterTokens
    let userId: string
    if (credential.split('.').length === 3) {
      const verified = await authCenterIntrospect(config, credential)
      if (!verified.active || !verified.userId) return fail(c, 401, 'invalid_credential')
      userId = verified.userId
      tokens = {
        accessToken: credential,
        refreshToken: '',
        expiresAt: decodeTokenExp(credential)
      }
    } else {
      try {
        tokens = await authCenterRefresh(config, credential)
      } catch {
        return fail(c, 401, 'invalid_credential')
      }
      userId = decodeTokenSub(tokens.accessToken) ?? ''
      if (!userId) return fail(c, 502, 'invalid_auth_center_token')
    }
    const code = codes.issue({
      userId,
      tokens,
      challenge: formValue(form, 'code_challenge'),
      state: formValue(form, 'state'),
      nonce: formValue(form, 'nonce')
    })
    const target = callbackUrl(formValue(form, 'redirect_uri'), code, formValue(form, 'state'))
    return target ? c.redirect(target) : fail(c, 400, 'invalid_redirect_uri')
  })

  // session 双入口：授权码换 session，或直接账号密码换 session。
  app.post('/v1/desktop/auth/session', async (c) => {
    const body = await jsonBody(c)
    if (typeof body.account === 'string' && typeof body.password === 'string') {
      if (!body.account || !body.password) return fail(c, 400, 'missing_credentials')
      try {
        const tokens = await authCenterLogin(config, body.account, body.password)
        const userId = decodeTokenSub(tokens.accessToken)
        return userId ? c.json(sessionResponse(tokens, userId)) : fail(c, 502, 'invalid_auth_center_token')
      } catch {
        return fail(c, 401, 'invalid_credentials')
      }
    }
    if (typeof body.code !== 'string' || typeof body.codeVerifier !== 'string') {
      return fail(c, 400, 'missing_code')
    }
    const challenge = b64url(createHash('sha256').update(body.codeVerifier).digest())
    const entry = codes.consume(body.code, challenge, typeof body.state === 'string' ? body.state : '')
    if (!entry) return fail(c, 400, 'invalid_code')
    return c.json(sessionResponse(entry.tokens, entry.userId))
  })

  // refresh：camelCase 入参转成 auth_center 的 snake_case 并映射响应。
  app.post('/v1/desktop/auth/refresh', async (c) => {
    const body = await jsonBody(c)
    if (typeof body.refreshToken !== 'string' || !body.refreshToken) {
      return fail(c, 400, 'missing_refresh_token')
    }
    try {
      const tokens = await idempotentRefresh(
        (token) => authCenterRefresh(config, token),
        body.refreshToken
      )
      const userId = decodeTokenSub(tokens.accessToken)
      return userId ? c.json(sessionResponse(tokens, userId)) : fail(c, 502, 'invalid_auth_center_token')
    } catch {
      return fail(c, 401, 'invalid_refresh_token')
    }
  })

  // relay-token：实时内省 + host ID 绑定校验，再签 ES256。
  app.post('/v1/desktop/auth/relay-token', async (c) => {
    const match = /^Bearer ([^\s]+)$/.exec(c.req.header('authorization') ?? '')
    if (!match?.[1]) return fail(c, 401, 'missing_bearer')
    const verified = await authCenterIntrospect(config, match[1])
    if (!verified.active || !verified.userId) return fail(c, 401, 'invalid_access_token')
    const body = await jsonBody(c)
    if (typeof body.relayHostId !== 'string' || typeof body.hostPublicKeyB64 !== 'string') {
      return fail(c, 400, 'missing_host_binding')
    }
    const expected = deriveRelayHostId(body.hostPublicKeyB64)
    if (!expected || expected !== body.relayHostId) return fail(c, 400, 'relay_host_id_mismatch')
    return c.json(issueRelayToken(config, privateKey, verified.userId, body.relayHostId))
  })

  app.post('/v1/desktop/auth/capabilities', (c) => c.json(bridgeCapabilities()))

  app.post('/v1/desktop/auth/profile', async (c) => {
    const body = await jsonBody(c)
    if (typeof body.refreshToken !== 'string' || !body.refreshToken) {
      return fail(c, 400, 'missing_refresh_token')
    }
    try {
      const tokens = await idempotentRefresh(
        (token) => authCenterRefresh(config, token),
        body.refreshToken
      )
      const userId = decodeTokenSub(tokens.accessToken)
      return userId ? c.json(sessionResponse(tokens, userId)) : fail(c, 502, 'invalid_auth_center_token')
    } catch {
      return fail(c, 401, 'invalid_refresh_token')
    }
  })

  app.post('/v1/desktop/auth/org', async (c) => {
    const body = await jsonBody(c)
    if (typeof body.refreshToken !== 'string' || !body.refreshToken) {
      return fail(c, 400, 'missing_refresh_token')
    }
    try {
      const tokens = await idempotentRefresh(
        (token) => authCenterRefresh(config, token),
        body.refreshToken
      )
      const userId = decodeTokenSub(tokens.accessToken)
      if (!userId) return fail(c, 502, 'invalid_auth_center_token')
      const session = sessionResponse(tokens, userId)
      return c.json({
        cloud: session.cloud,
        organizations: [],
        capabilities: session.capabilities
      })
    } catch {
      return fail(c, 401, 'invalid_refresh_token')
    }
  })

  app.post('/v1/desktop/auth/logout', async (c) => {
    const body = await jsonBody(c)
    if (typeof body.refreshToken === 'string' && body.refreshToken) {
      await authCenterLogout(config, body.refreshToken).catch(() => undefined)
    }
    return c.json({ ok: true })
  })

  return app
}
