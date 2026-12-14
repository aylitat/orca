import { serve } from '@hono/node-server'
import { CodeStore } from './code-store.js'
import { loadBridgeConfig } from './config.js'
import { createJwks, loadOrCreateEcKey } from './keys.js'
import { createBridgeApp } from './routes.js'

const config = loadBridgeConfig()
const privateKey = loadOrCreateEcKey(config.RELAY_ES256_KEY_PATH)
const jwks = createJwks(privateKey, config.RELAY_ES256_KID)
const codes = new CodeStore(config.AUTH_CODE_TTL * 1000)
const app = createBridgeApp({ config, jwks, privateKey, codes })

// 启动 HTTP 服务；密钥与配置在启动阶段一次性加载。
const server = serve({ fetch: app.fetch, port: config.PORT }, (info) => {
  console.log(
    `[orca-relay-auth-bridge] listening on ${config.BRIDGE_PUBLIC_ORIGIN} (port ${info.port})`
  )
})

// 优雅退出：停止接受新连接即可，令牌签发是无状态操作。
const shutdown = (): void => {
  server.close(() => process.exit(0))
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
