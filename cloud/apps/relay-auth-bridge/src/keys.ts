import { createPrivateKey, createPublicKey, generateKeyPairSync, type KeyObject } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

// Base64URL 编码：去填充，供 JWT 签名接入点共用。
export function b64url(data: Uint8Array): string {
  return Buffer.from(data).toString('base64url')
}

// 加载或首次生成 EC P-256 私钥，文件权限 600。
export function loadOrCreateEcKey(path: string): KeyObject {
  if (!existsSync(path)) {
    mkdirSync(dirname(path), { recursive: true })
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
    writeFileSync(path, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
  }
  return createPrivateKey(readFileSync(path))
}

// 构造只含 bridge 签名公钥的 JWKS，kid 与签发 header 对应。
export function createJwks(privateKey: KeyObject, kid: string): { keys: Record<string, string>[] } {
  const jwk = createPublicKey(privateKey).export({ format: 'jwk' }) as { x?: string; y?: string }
  if (!jwk.x || !jwk.y) throw new Error('ec_public_key_missing_xy')
  return {
    keys: [
      {
        kty: 'EC',
        crv: 'P-256',
        x: jwk.x,
        y: jwk.y,
        use: 'sig',
        alg: 'ES256',
        kid
      }
    ]
  }
}
