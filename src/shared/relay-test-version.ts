/**
 * 自建 relay 联调测试版本标记。
 * 桌面标题栏、桌面配对页、手机连接诊断页共用此值，便于一眼确认两端跑的是同一套构建。
 * 唯一数据源：仓库根 .env.orca-bridge.local 的 ORCA_RELAY_TEST_VERSION。
 *   - 桌面：Vite 通过 __RELAY_TEST_VERSION__ define 注入；
 *   - 手机：scripts/babel-plugin-relay-test-version.cjs 在转换期把该标识符替换为字面量。
 * 两端都不使用 process.env.EXPO_PUBLIC_*（dev server 多 worker 不可靠，且会触发
 * expo/virtual/env 虚拟 import，在 src/shared 外部文件里解析失败）。
 * 改版本只改那一处 env，重新打包即可；下方三元兜底仅作未注入时保护。
 */
declare const __RELAY_TEST_VERSION__: string

export const RELAY_TEST_VERSION: string =
  typeof __RELAY_TEST_VERSION__ === 'string' && __RELAY_TEST_VERSION__.length > 0
    ? __RELAY_TEST_VERSION__
    : 'relay-test-1'
