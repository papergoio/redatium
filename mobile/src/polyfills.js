/**
 * Polyfills for React Native to support Web3/MetaMask SDK
 */

// Import core polyfills first
import 'react-native-get-random-values';
import 'react-native-url-polyfill/auto';

// Process polyfill
import process from 'process';
if (typeof global.process === 'undefined') {
  global.process = process;
}
global.process.browser = true;
global.process.version = 'v16.0.0';
global.process.env = global.process.env || {};

// Add process.nextTick polyfill
if (typeof global.process.nextTick === 'undefined') {
  global.process.nextTick = (callback, ...args) => {
    setTimeout(() => callback(...args), 0);
  };
}

// Buffer polyfill
import { Buffer } from 'buffer';
if (typeof global.Buffer === 'undefined') {
  global.Buffer = Buffer;
}

// Stream polyfill
if (typeof global.stream === 'undefined') {
  global.stream = require('stream-browserify');
}

// Events polyfill
import { EventEmitter } from 'events';
if (typeof global.EventEmitter === 'undefined') {
  global.EventEmitter = EventEmitter;
}

// Crypto polyfill
if (typeof global.crypto === 'undefined') {
  const crypto = require('crypto-browserify');
  global.crypto = crypto;
}

// Additional Node.js globals
global.setImmediate = global.setImmediate || ((fn, ...args) => setTimeout(fn, 0, ...args));
global.clearImmediate = global.clearImmediate || clearTimeout;

// Console polyfill enhancements
if (typeof console.debug === 'undefined') {
  console.debug = console.log;
}

// WebSocket polyfill for React Native
if (typeof global.WebSocket === 'undefined') {
  global.WebSocket = require('react-native').WebSocket;
}

// Location and navigator polyfills
if (typeof global.location === 'undefined') {
  global.location = {
    href: 'https://localhost',
    protocol: 'https:',
    host: 'localhost',
    hostname: 'localhost',
    port: '',
    pathname: '/',
    search: '',
    hash: ''
  };
}

if (typeof global.navigator === 'undefined') {
  global.navigator = {
    userAgent: 'ReactNative',
    product: 'ReactNative'
  };
}

// Performance API polyfill
if (typeof global.performance === 'undefined') {
  global.performance = {
    now: () => Date.now()
  };
}

console.log('✅ All polyfills loaded successfully');
