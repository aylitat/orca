import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReleaseAssetPolicyLiveUpdater } from './release-asset-policy-live-update'

// Local patch regression: offline mode must not send the remote policy request.
describe('ReleaseAssetPolicyLiveUpdater offline mode', () => {
  const original = process.env.ORCA_OFFLINE_MODE
  afterEach(() => {
    if (original === undefined) {
      delete process.env.ORCA_OFFLINE_MODE
    } else {
      process.env.ORCA_OFFLINE_MODE = original
    }
  })

  it('does not fetch when offline (default)', async () => {
    delete process.env.ORCA_OFFLINE_MODE
    const fetch = vi.fn()
    const updater = new ReleaseAssetPolicyLiveUpdater({} as never, {
      userDataPath: 'unused',
      appVersion: '1.4.291',
      isPackaged: true,
      fetch
    })
    await updater.start()
    updater.stop()
    expect(fetch).not.toHaveBeenCalled()
  })
})
