import { createHash, randomUUID, sign as cryptoSign, type KeyObject } from 'node:crypto'
import type { BridgeConfig } from './config.js'
import { b64url } from './keys.js'

// 与桌面 deriveRelayHostId 一致：sha256(pubkey) 的 base64url 前 16 位。
export function deriveRelayHostId(hostPublicKeyB64: string): string | null {
  const publicKey = Buffer.from(hostPublicKeyB64, 'base64')
  if (publicKey.length !== 32) return null
  return b64url(createHash('sha256').update(publicKey).digest()).slice(0, 16)
}

// 签发 relay 接受的 ES256 JWT：iss/aud/purpose/prof/relayHostId 均为硬性要求。
export function issueRelayToken(
  config: BridgeConfig,
  privateKey: KeyObject,
  userId: string,
  relayHostId: string
): { relayToken: string; expiresAt: number } {
  const now = Math.floor(Date.now() / 1000)
  const expiresAt = now + config.RELAY_TOKEN_TTL
  const header = { alg: 'ES256', typ: 'JWT', kid: config.RELAY_ES256_KID }
  const payload = {
    iss: config.BRIDGE_PUBLIC_ORIGIN,
    aud: 'orca-relay',
    sub: userId,
    prof: userId,
    relayHostId,
    purpose: 'host-control',
    iat: now,
    exp: expiresAt,
    jti: randomUUID()
  }
  const signingInput = `${b64url(Buffer.from(JSON.stringify(header)))}.${b64url(Buffer.from(JSON.stringify(payload)))}`
  const signature = cryptoSign('sha256', Buffer.from(signingInput), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363'
  })
  return { relayToken: `${signingInput}.${b64url(signature)}`, expiresAt }
}
