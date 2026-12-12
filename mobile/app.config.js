// Bare expo-notifications defaults to sandbox entitlements while non-dev push-token.ts reports production, silently losing TestFlight/App Store pushes.
// Derive APNs mode from release workflow env; Expo still supplies app.json, including Fastlane version/buildNumber rewrites, for everything else.
const APS_ENVIRONMENT =
  process.env.ORCA_IOS_APS_ENVIRONMENT === 'production' ? 'production' : 'development'

// CMake 3.22.1 (Android SDK default) bundles Ninja 1.10.2, which fails on Windows
// paths > 260 chars under the New Architecture. 3.31.6 bundles Ninja 1.12.1 with
// long-path support. Only Windows needs it; EAS/Linux builds must keep the default.
const CMAKE_VERSION = process.platform === 'win32' ? '3.31.6' : undefined

module.exports = ({ config }) => ({
  ...config,
  // `expo run` installs a dev-client build cached for the current native fingerprint instead of
  // rebuilding; scripts/native-client.mjs populates the cache.
  buildCacheProvider: { plugin: './scripts/native-build-cache.cjs' },
  ios: {
    ...config.ios,
    entitlements: { ...config.ios?.entitlements, 'aps-environment': APS_ENVIRONMENT }
  },
  plugins: (config.plugins ?? []).map((plugin) => {
    if (plugin === 'expo-notifications') {
      return [
        'expo-notifications',
        {
          enableBackgroundRemoteNotifications: true,
          mode: APS_ENVIRONMENT,
          icon: './assets/notification-icon.png'
        }
      ]
    }
    if (CMAKE_VERSION && Array.isArray(plugin) && plugin[0] === 'expo-build-properties') {
      const [name, options = {}] = plugin
      return [
        name,
        {
          ...options,
          android: { ...options.android, cmakeVersion: CMAKE_VERSION }
        }
      ]
    }
    return plugin
  })
})
