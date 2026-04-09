const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const defaultConfig = getDefaultConfig(__dirname);
const {assetExts, sourceExts} = defaultConfig.resolver;

const config = {
  transformer: {
    babelTransformerPath: require.resolve('react-native-svg-transformer'),
  },
  resolver: {
    assetExts: assetExts.filter(ext => ext !== 'svg'),
    sourceExts: [...sourceExts, 'svg'],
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
