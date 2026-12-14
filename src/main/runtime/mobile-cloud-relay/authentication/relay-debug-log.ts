import { appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { getAppEnvironment } from '../../../../shared/app-lifecycle/app-environment'

/** 诊断：把 relay 鉴权决策追加写入 userData/relay-debug.log（stdout 捕获不到主进程 console）。 */
export function relayDebugLog(message: string): void {
  try {
    appendFileSync(
      join(getAppEnvironment().getPath('userData'), 'relay-debug.log'),
      `${new Date().toISOString()} ${message}\n`
    )
  } catch {
    // 诊断日志不得影响主流程
  }
}
