const { getDefaultConfig } = require('expo/metro-config');

/**
 * Expo SDK 52+ auto-configures monorepo resolution.
 * Do NOT set disableHierarchicalLookup / custom nodeModulesPaths —
 * with pnpm those overrides break transitive deps (invariant, whatwg-fetch, …).
 */
const config = getDefaultConfig(__dirname);

module.exports = config;
