@echo off
REM 捕获打包版 Orca 的 stdout/stderr 到文件，用于定位 relay control 断开原因。
REM 用法：先关闭所有 Orca 进程，再双击本脚本或运行它，复现一次扫码，然后看 desktop-relay.log。
cd /d f:\project\ORCA\dist\win-unpacked
set ORCA_CLOUD_API_URL=https://bridge.hisdonkey.com
set ORCA_CLOUD_CLIENT_ID=orca-desktop
set ORCA_RELAY_URL=https://relay.hisdonkey.com
Orca.exe > f:\project\ORCA\desktop-relay.log 2>&1
