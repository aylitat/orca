# Orca 开发与编译指南

本文集中说明本地开发（dev）与正式包编译的入口命令。所有脚本定义以 [`package.json`](../package.json) 为准，背景与排错见 [`development.md`](./development.md) 与 [`CONTRIBUTING.md`](../.github/CONTRIBUTING.md)。

## 1. 环境准备（首次）

前置依赖：

- Node 24
- pnpm：`package.json` 的 `packageManager` 字段（当前 `pnpm@12.18.0`）
- Bun：版本见 [`config/.bun-version`](../config/.bun-version)
- C++ 工具链 + Python 3：`pnpm install` 会编译 `node-pty` 等原生模块

平台工具链：

- **macOS**：Xcode Command Line Tools（`xcode-select --install`）
- **Windows**：Python 3 + Visual Studio Build Tools 的「Desktop development with C++」工作负载
- **Linux**：C++ 工具链、Python 3、Electron 依赖库、`xvfb`；Ubuntu 24.04+ / Debian 13+：

  ```bash
  sudo apt-get update && sudo apt-get install -y build-essential python3 xvfb libgtk-3-0 libnss3 libgbm1 libasound2t64
  ```

安装命令：

```bash
pnpm install
   # mobile/ 有独立 lockfile
pnpm -C mobile install --frozen-lockfile
```

Windows 上 `corepack enable` 若因 `EPERM` 失败（Node 装在 `C:\Program Files\nodejs` 且非提权 shell），改用 `npm install -g pnpm@<版本>`。

Node 版本边界：服务端/worker/打包依赖目标 Node 24；兼容 launcher 与 CLI 目标 Node 18，由 launcher 加载服务端代码前切换到内置 Node 24。不要把 Node 24 API 或服务端 import 带入这些兼容路径。

`mobile/pnpm-lock.yaml` 变化时，重新执行 `pnpm -C mobile install --frozen-lockfile`。

`mobile/` 被根 `pnpm-workspace.yaml` 显式排除（独立 workspace / lockfile，避免 `ERR_PNPM_UNUSED_PATCH`），所以根 workspace 的 `pnpm --filter mobile ...` 匹配不到它——所有 mobile 命令一律用 `pnpm -C mobile <script>` 或在 `mobile/` 目录内执行。

## 2. 开发模式（dev）

| 命令                    | 作用                                                                        | 定义位置           |
| ----------------------- | --------------------------------------------------------------------------- | ------------------ |
| `pnpm dev`              | 主力命令：构建 workspace 包 → 确保 Electron 运行时 → 启动 electron-vite dev | `package.json:131` |
| `pnpm dev:web`          | 仅浏览器渲染进程（`vite.web.config.ts`，`127.0.0.1`）                       | `package.json:135` |
| `pnpm start`            | 预览已构建产物（electron-vite preview）                                     | `package.json:130` |
| `pnpm dev:fresh`        | 临时 profile，退出即删                                                      | `package.json:133` |
| `pnpm dev:seed-profile` | 从已有 profile 复制数据做种子                                               | `package.json:134` |

`pnpm dev` 的底层链路：

```
build-workspace-packages.mjs
  → ensure-native-runtime.mjs --runtime=electron
  → run-electron-vite-dev.mjs
```

多实例与 profile（`development.md:25`）：

- linked Git worktree 自动使用独立 profile、renderer 端口（从 15200 起）、CDP 端口（从 9333 起），多个 worktree 可并行；主检出用共享 `orca-dev` profile。
- 选中项打印在 `ORCA_DEV_INSTANCE` 行，并写入 `out/dev-instance.json`。
- 覆盖方式：`pnpm dev --shared-profile` / `--worktree-profile`、`ORCA_DEV_PROFILE`、`ORCA_DEV_USER_DATA_PATH`、`REMOTE_DEBUGGING_PORT`、`ORCA_DEV_RENDERER_PORT`、`--seed-profile`。
- dev 构建无法解密已安装 app 加密的密钥；需要保持登录态时从 `orca-dev` 播种。

排错项（`development.md:52`）：

- 主进程重建慢：`pnpm dev` 前设 `ORCA_DEV_MAIN_SOURCEMAPS=0`
- 渲染进程异常：设 `ORCA_DEV_BUNDLED=0` 关闭 bundled dev 模式并上报

## 3. 编译正式包

构建是分层组合的，按目标选择：

| 命令                            | 作用                                                                                       | 定义位置           |
| ------------------------------- | ------------------------------------------------------------------------------------------ | ------------------ |
| `pnpm build:packages`           | 构建所有 workspace 包                                                                      | `package.json:234` |
| `pnpm build:electron-vite`      | Electron 主进程 / 渲染进程产物                                                             | `package.json:170` |
| `pnpm build:cli`                | CLI 产物                                                                                   | `package.json:166` |
| `pnpm build:desktop`            | `typecheck` + 桌面资源（wsl-guest / CLI / electron-vite / web-from-renderer / mobile-web） | `package.json:176` |
| `pnpm build`                    | 完整开发态构建 = `build:desktop` + `build:native`                                          | `package.json:179` |
| `pnpm build:release`            | 正式发布构建：wsl-guest + native + 校验 + CLI + electron-vite + web manifest + mobile-web  | `package.json:180` |
| `pnpm build:release:javascript` | 只构建 JS 部分，跳过 native/host                                                           | `package.json:181` |
| `pnpm build:release:host`       | 只构建 host 部分（wsl-guest + native + 校验）                                              | `package.json:183` |

安装包由 electron-builder 产出，配置在 [`config/electron-builder.config.cjs`](../config/electron-builder.config.cjs)：

| 命令                     | 产物                                       | 定义位置           |
| ------------------------ | ------------------------------------------ | ------------------ |
| `pnpm build:unpack`      | `--dir`，仅解包目录                        | `package.json:191` |
| `pnpm build:win`         | Windows 安装包                             | `package.json:192` |
| `pnpm build:win:arm64`   | Windows ARM64                              | `package.json:193` |
| `pnpm build:mac`         | macOS 本地构建                             | `package.json:195` |
| `pnpm build:mac:release` | 正式 macOS release（`ORCA_MAC_RELEASE=1`） | `package.json:196` |
| `pnpm build:linux`       | Linux（含本地构建脚本）                    | `package.json:197` |

发布流程注意事项（`development.md:46`）：

- 跨架构构建（含 `build:mac` 的 x64 + arm64）前先运行 `pnpm install:release`，它会以 `--cpu=current,x64,arm64` 安装。
- Linux 上 `build`、`build:native` 与打包需要运行中的 Docker（clipboard helper）；原生 Wayland 开发先 `pnpm build:native` 再 `pnpm dev`。
- 本地安装使用 pnpm 全局虚拟 store（`~/pnpm/store`），不要在 home 目录保留 `node_modules`；用 `ORCA_PNPM_GLOBAL_VIRTUAL_STORE=0` 退出该模式。
- 版本升级、tag 与发版由维护者通过 Cut Release workflow 管理，不要自行改版本号（`CONTRIBUTING.md:69`）。

## 4. 手机端编译

`mobile/` 的安装与生成产物是手机端编译的前置条件。切分支/tag 后先在 `mobile/` 重新安装，触发 `postinstall` 的 5 个脚本生成 gitignore 的构建产物（`terminal-webview-engine*` / `mermaid-page-engine.generated.ts` / `katex-page-style.generated.ts` / `terminal-webview-document-script.generated.ts` / `locales-compressed/`）：

```bash
pnpm -C mobile install --frozen-lockfile
# install 未触发 postinstall 时补跑：
pnpm -C mobile run postinstall
```

遗漏这步时，`pnpm build:mobile-web` 会报 `Could not resolve "./mermaid-page-engine.generated"`——该文件由 `mobile/scripts/build-mermaid-page-engine.mjs` 生成，不属于 git 跟踪内容。

编译入口：

| 命令                        | 作用                                                | 定义位置                 |
| --------------------------- | --------------------------------------------------- | ------------------------ |
| `pnpm run build:mobile-web` | 手机端 Web bundle（桌面打包流程的一环，根目录执行） | `package.json:175`       |
| `pnpm -C mobile start`      | Expo 开发服务器                                     | `mobile/package.json:7`  |
| `pnpm -C mobile android`    | 编译并运行到 Android 模拟器/设备                    | `mobile/package.json:8`  |
| `pnpm -C mobile ios`        | 编译并运行到 iOS 模拟器（需 macOS）                 | `mobile/package.json:9`  |
| `pnpm -C mobile typecheck`  | 手机端类型检查                                      | `mobile/package.json:13` |

单独验证手机端 Web 产物（比跑完整 `build:unpack` 快）：

```bash
pnpm run build:mobile-web
```

## 5. PR 前标准检查

在 `mobile/` 安装之后，运行与 CI 相同的检查（`CONTRIBUTING.md:40`）：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

增量检查：`pnpm check:changed`（仓库 gate，跑 format/lint/typecheck/受影响测试/ratchet，只打印失败；通过后会被缓存）。重复 typecheck 用 `pnpm tc`（或 `pnpm tc:node`、`pnpm tc:web`、`pnpm tc:cli`），编辑共享测试后跑 `pnpm tc:node`。

## 6. 最短路径速查

```bash
# 本地开发
pnpm install
pnpm -C mobile install --frozen-lockfile
pnpm dev

# 只编译手机端
pnpm run build:mobile-web          # Web bundle（根目录）
pnpm -C mobile android             # 原生 Android
pnpm -C mobile start               # Expo dev server

# 打正式包（当前 Windows 平台）
pnpm build:release
pnpm build:win

# 跨架构时才需要
pnpm install:release
```
