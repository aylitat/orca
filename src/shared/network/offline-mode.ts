/**
 * 离线安全模式：本地化编译 + 本地 LLM 场景下，默认禁止一切自动远端请求。
 * 仅在显式设置 ORCA_OFFLINE_MODE=0 时恢复官方联机能力（默认“1”即离线）。
 */
export function isOfflineMode(): boolean {
  return process.env.ORCA_OFFLINE_MODE !== '0'
}
