/**
 * Shim for TextEncoder/TextDecoder - loaded before everything else
 */

// Import text-encoding-polyfill - this automatically sets global.TextEncoder/TextDecoder
require('text-encoding-polyfill');

// Verify they're set
if (typeof global.TextDecoder === 'function' && typeof global.TextEncoder === 'function') {
  console.log('✅ TextEncoder/TextDecoder polyfill loaded successfully');
} else {
  console.error('❌ Failed to polyfill TextEncoder/TextDecoder');
  console.error('TextEncoder type:', typeof global.TextEncoder);
  console.error('TextDecoder type:', typeof global.TextDecoder);
}
