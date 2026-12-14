// 自建 relay 只托管 relay 能力，其余云功能（artifacts/push/connector）本实例不提供，
// 因此只把 relay.use 置 true；其余 flag 保持缺省（关闭），避免把客户端指向不存在的后端。
export const BRIDGE_CAPABILITY_FLAGS: Record<string, boolean> = {
  'relay.use': true
}

// 构造桌面端 normalizeCapabilities 接受的能力对象。
export function bridgeCapabilities(now: number = Date.now()): {
  flags: Record<string, boolean>
  refreshedAt: number
} {
  return { flags: { ...BRIDGE_CAPABILITY_FLAGS }, refreshedAt: now }
}
