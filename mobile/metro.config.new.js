const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 */
const defaultConfig = getDefaultConfig(__dirname);

const config = {
  transformer: {
    ...defaultConfig.transformer,
    babelTransformerPath: require.resolve('react-native-svg-transformer'),
  },
  resolver: {
    ...defaultConfig.resolver,
    assetExts: defaultConfig.resolver.assetExts.filter(ext => ext !== 'svg'),
    sourceExts: [...defaultConfig.resolver.sourceExts, 'svg'],
    // Keep the crypto polyfills
    alias: {
      'node:crypto': require.resolve('crypto-browserify'),
      'crypto': require.resolve('crypto-browserify'),
      'stream': require.resolve('stream-browserify'),
      'buffer': require.resolve('buffer'),
      'events': require.resolve('events'),
      'assert': require.resolve('assert'),
      'util': require.resolve('util'),
      'process': require.resolve('process/browser'),
    },
    extraNodeModules: {
      'node:crypto': require.resolve('crypto-browserify'),
      'crypto': require.resolve('crypto-browserify'),
      'stream': require.resolve('stream-browserify'),
      'buffer': require.resolve('buffer'),
      'events': require.resolve('events'),
      'assert': require.resolve('assert'),
      'util': require.resolve('util'),
      'process': require.resolve('process/browser'),
    },
  },
};

module.exports = mergeConfig(defaultConfig, config);