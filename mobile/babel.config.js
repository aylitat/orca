module.exports = function (api) {
  api.cache(true)
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      './scripts/babel-plugin-lucide-direct-imports.cjs',
      './scripts/babel-plugin-relay-test-version.cjs'
    ]
  }
}
