import { randomBytes } from 'node:crypto'
import type { AuthCenterTokens } from './auth-center.js'

export type StoredCode = {
  userId: string
  tokens: AuthCenterTokens
  challenge: string
  state: string
  nonce: string
  expiresAt: number
}

// 进程内一次性授权码存储：单实例自建场景足够，多实例可在同一接口后换 Redis。
export class CodeStore {
  private readonly codes = new Map<string, StoredCode>()

  constructor(private readonly ttlMs: number) {}

  // 签发绑定 PKCE 参数的一次性 code。
  issue(input: Omit<StoredCode, 'expiresAt'>): string {
    this.prune()
    const code = randomBytes(24).toString('base64url')
    this.codes.set(code, { ...input, expiresAt: Date.now() + this.ttlMs })
    return code
  }

  // 消费 code：校验 challenge/state，成功后立即删除防重放。
  consume(code: string, challenge: string, state: string): StoredCode | null {
    this.prune()
    const entry = this.codes.get(code)
    if (!entry || entry.challenge !== challenge || entry.state !== state) return null
    this.codes.delete(code)
    return entry
  }

  // 清理过期 code，避免无界增长。
  private prune(): void {
    const now = Date.now()
    for (const [code, entry] of this.codes) {
      if (entry.expiresAt <= now) this.codes.delete(code)
    }
  }
}
