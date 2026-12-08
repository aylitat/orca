import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { isPathWithin, realPathWithinRoot } from './skill-source-containment'

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('isPathWithin', () => {
  it('compares by path segments, not string prefix', () => {
    const root = join(tmpdir(), 'a', 'skills')
    expect(isPathWithin(root, root)).toBe(true)
    expect(isPathWithin(root, join(root, 'x', 'SKILL.md'))).toBe(true)
    expect(isPathWithin(root, `${root}-evil`)).toBe(false)
    expect(isPathWithin(root, join(root, '..', 'other'))).toBe(false)
    expect(isPathWithin(root, join(root, '..foo'))).toBe(true)
  })
})

describe('realPathWithinRoot', () => {
  it('accepts an inside folder and rejects a link that leaves the root', async () => {
    const base = await mkdtemp(join(tmpdir(), 'skill-contain-'))
    dirs.push(base)
    const root = join(base, 'skills')
    const outside = join(base, 'outside')
    await mkdir(join(root, 'inside'), { recursive: true })
    await mkdir(outside, { recursive: true })
    await writeFile(join(outside, 'SKILL.md'), 'x')
    await symlink(outside, join(root, 'escape'), process.platform === 'win32' ? 'junction' : 'dir')
    expect(await realPathWithinRoot(root, join(root, 'inside'))).not.toBeNull()
    expect(await realPathWithinRoot(root, join(root, 'escape'))).toBeNull()
    expect(await realPathWithinRoot(root, join(root, 'missing'))).toBeNull()
  })
})
