// 自建 relay 联调版本标记：把仓库根 .env.orca-bridge.local 的 ORCA_RELAY_TEST_VERSION
// 在 Babel 转换期替换源码中的 __RELAY_TEST_VERSION__ 标识符为字面量。
// 不依赖 process.env.EXPO_PUBLIC_*（dev server 多 worker 下不可靠，且会触发 Expo 的
// expo/virtual/env 虚拟 import，在 src/shared 外部文件里解析失败）。
const fs = require('node:fs')
const path = require('node:path')
const { config: loadEnvFile } = require('dotenv')

const ENV_PATH = path.resolve(__dirname, '..', '..', '.env.orca-bridge.local')
const MARKER = '__RELAY_TEST_VERSION__'

function readVersion() {
  let fromEnv = ''
  try {
    fromEnv = (process.env.ORCA_RELAY_TEST_VERSION || '').trim()
  } catch {}
  if (fromEnv) return fromEnv
  try {
    if (fs.existsSync(ENV_PATH)) {
      const parsed = loadEnvFile({ path: ENV_PATH, processEnv: {} }).parsed || {}
      if (parsed.ORCA_RELAY_TEST_VERSION) return parsed.ORCA_RELAY_TEST_VERSION.trim()
    }
  } catch {}
  return 'relay-test-1'
}

module.exports = function relayTestVersionPlugin({ types: t }) {
  const version = readVersion()
  return {
    name: 'orca-relay-test-version',
    visitor: {
      Identifier(path) {
        if (path.node.name === MARKER) {
          path.replaceWith(t.stringLiteral(version))
        }
      }
    }
  }
}
