import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..')
const defaultUnpackDir = path.join(repoRoot, 'dist', 'win-unpacked')
const ownScript = import.meta.filename

/**
 * Enumerate Win32 Orca processes still pointing at the unpacked build output directory.
 * The directory is passed via the environment so PowerShell's own command line never matches it.
 */
function listStaleProcesses(outputDir) {
  if (process.platform !== 'win32' || !existsSync(outputDir)) {
    return []
  }
  const script = `
    $dir = $env:ORCA_CLEANUP_OUTPUT_DIR
    Get-CimInstance Win32_Process |
      Where-Object {
        ($_.Name -eq 'Orca.exe' -or $_.Name -eq 'electron.exe') -and
        ($_.ExecutablePath -like "$dir*" -or $_.CommandLine -like "*$dir*")
      } |
      Select-Object ProcessId, Name, ExecutablePath |
      ConvertTo-Json -Compress
  `
  const output = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    {
      encoding: 'utf8',
      env: { ...process.env, ORCA_CLEANUP_OUTPUT_DIR: outputDir },
      stdio: ['ignore', 'pipe', 'ignore']
    }
  ).trim()
  if (!output) {
    return []
  }
  const parsed = JSON.parse(output)
  return (Array.isArray(parsed) ? parsed : [parsed]).filter(
    (entry) => Number.isInteger(entry?.ProcessId) && entry.ProcessId !== process.pid
  )
}

/**
 * Stop stale unpacked-app processes so electron-builder can replace dist/win-unpacked without EBUSY.
 */
export async function cleanupStaleUnpackProcesses(outputDir = defaultUnpackDir) {
  const stale = listStaleProcesses(outputDir)
  if (stale.length === 0) {
    return []
  }
  const pids = stale.map((entry) => entry.ProcessId)
  for (const pid of pids) {
    try {
      execFileSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' })
    } catch {
      // Process may have exited between enumeration and termination.
    }
  }
  const deadline = Date.now() + 5_000
  while (Date.now() < deadline) {
    if (listStaleProcesses(outputDir).length === 0) {
      return stale
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(
    `stale unpacked-app processes still holding ${outputDir}: ${listStaleProcesses(outputDir)
      .map((entry) => entry.ProcessId)
      .join(', ')}`
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === ownScript) {
  const stopped = await cleanupStaleUnpackProcesses()
  if (stopped.length > 0) {
    console.log(
      `[cleanup-stale-unpack] stopped ${stopped.length} process(es): ${stopped.map((entry) => `${entry.Name}(${entry.ProcessId})`).join(', ')}`
    )
  }
}
