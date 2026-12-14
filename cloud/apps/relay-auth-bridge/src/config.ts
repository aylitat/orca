import { z } from 'zod'

// 校验并规范化对外 origin：非 loopback 必须 HTTPS，且不能带路径。
function canonicalOrigin(value: string, name: string): string {
  const url = new URL(value)
  if (url.origin !== value || url.pathname !== '/') {
    throw new Error(`${name} must be an origin without path`)
  }
  const loopback = ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) {
    throw new Error(`${name} must use HTTPS outside loopback`)
  }
  return value
}

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  BRIDGE_PUBLIC_ORIGIN: z.string().url(),
  AUTH_CENTER_BASE_URL: z.string().url(),
  AUTH_CENTER_SERVICE_TOKEN: z.string().min(1),
  RELAY_ES256_KEY_PATH: z.string().default('./data/relay-auth-bridge/es256.pem'),
  RELAY_ES256_KID: z.string().min(1).default('bridge-es256-2026-01'),
  RELAY_TOKEN_TTL: z.coerce.number().int().positive().max(3600).default(300),
  AUTH_CODE_TTL: z.coerce.number().int().positive().max(3600).default(300),
  AUTH_CENTER_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000)
})

export type BridgeConfig = z.infer<typeof EnvSchema>

// 读取 bridge 环境变量；密钥路径与 TTL 均有本地默认值。
export function loadBridgeConfig(env: NodeJS.ProcessEnv = process.env): BridgeConfig {
  const parsed = EnvSchema.parse(env)
  return {
    ...parsed,
    BRIDGE_PUBLIC_ORIGIN: canonicalOrigin(parsed.BRIDGE_PUBLIC_ORIGIN, 'BRIDGE_PUBLIC_ORIGIN'),
    // auth_center 走内网，允许 http；仅校验它是合法 URL 且无路径。
    AUTH_CENTER_BASE_URL: internalOrigin(parsed.AUTH_CENTER_BASE_URL)
  }
}

// 内部服务 origin：允许 http，但不能带路径。
function internalOrigin(value: string): string {
  const url = new URL(value)
  if (url.origin !== value || url.pathname !== '/') {
    throw new Error('AUTH_CENTER_BASE_URL must be an origin without path')
  }
  return value
}
