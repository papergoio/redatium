const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const defaultConfig = getDefaultConfig(__dirname);

const config = {
  transformer: {
    ...defaultConfig.transformer,
    babelTransformerPath: require.resolve('react-native-svg-transformer'),
  },
  resolver: {
    ...defaultConfig.resolver,
    // Block deprecated crypto package - must use crypto-browserify instead
    blockList: [
      /node_modules\/crypto\//,
    ],
    assetExts: (defaultConfig.resolver.assetExts || []).filter(ext => ext !== 'svg'),
    sourceExts: [...(defaultConfig.resolver.sourceExts || ['js', 'jsx', 'ts', 'tsx', 'json']), 'svg'],
    alias: {
      'node:crypto': require.resolve('crypto-browserify'),
      'crypto': require.resolve('crypto-browserify'),
      'stream': require.resolve('readable-stream'),
      'buffer': require.resolve('buffer'),
      'events': require.resolve('events'),
      'assert': require.resolve('assert'),
      'util': require.resolve('util'),
      'process': require.resolve('process/browser'),
      'path': require.resolve('path'),
      'os': require.resolve('os'),
      'url': require.resolve('url'),
      'http': require.resolve('stream-http'),
      'https': require.resolve('https-browserify'),
      'zlib': require.resolve('browserify-zlib'),
      'console': require.resolve('console-browserify'),
      'constants': require.resolve('constants-browserify'),
      'domain': require.resolve('domain-browser'),
      'punycode': require.resolve('punycode'),
      'querystring': require.resolve('querystring-es3'),
      'string_decoder': require.resolve('string_decoder'),
      'vm': require.resolve('vm-browserify'),
      'timers': require.resolve('timers-browserify'),
      'tty': require.resolve('tty-browserify'),
      '_stream_duplex': require.resolve('readable-stream/lib/_stream_duplex'),
      '_stream_passthrough': require.resolve('readable-stream/lib/_stream_passthrough'),
      '_stream_readable': require.resolve('readable-stream/lib/_stream_readable'),
      '_stream_transform': require.resolve('readable-stream/lib/_stream_transform'),
      '_stream_writable': require.resolve('readable-stream/lib/_stream_writable'),
    },
    extraNodeModules: {
      'node:crypto': require.resolve('crypto-browserify'),
      'crypto': require.resolve('crypto-browserify'),
      'stream': require.resolve('readable-stream'),
      'buffer': require.resolve('buffer'),
      'events': require.resolve('events'),
      'assert': require.resolve('assert'),
      'util': require.resolve('util'),
      'process': require.resolve('process/browser'),
      'path': require.resolve('path'),
      'os': require.resolve('os'),
      'url': require.resolve('url'),
      'http': require.resolve('stream-http'),
      'https': require.resolve('https-browserify'),
      'zlib': require.resolve('browserify-zlib'),
      'console': require.resolve('console-browserify'),
      'constants': require.resolve('constants-browserify'),
      'domain': require.resolve('domain-browser'),
      'punycode': require.resolve('punycode'),
      'querystring': require.resolve('querystring-es3'),
      'string_decoder': require.resolve('string_decoder'),
      'vm': require.resolve('vm-browserify'),
      'timers': require.resolve('timers-browserify'),
      'tty': require.resolve('tty-browserify'),
      '_stream_duplex': require.resolve('readable-stream/lib/_stream_duplex'),
      '_stream_passthrough': require.resolve('readable-stream/lib/_stream_passthrough'),
      '_stream_readable': require.resolve('readable-stream/lib/_stream_readable'),
      '_stream_transform': require.resolve('readable-stream/lib/_stream_transform'),
      '_stream_writable': require.resolve('readable-stream/lib/_stream_writable'),
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);