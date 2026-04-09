const { defineConfig, devices } = require('@playwright/test');

/**
 * Playwright Configuration for SOLIDUS Blockchain Testing
 *
 * This configuration sets up Playwright to test MetaMask integration
 * with the dummy UI for blockchain transactions.
 */

module.exports = defineConfig({
  testDir: './tests/playwright',

  // Test timeout
  timeout: 60000, // 60 seconds per test

  // Global timeout for the entire test suite
  globalTimeout: 600000, // 10 minutes

  // Expect timeout for assertions
  expect: {
    timeout: 10000 // 10 seconds
  },

  // Number of retries on failure
  retries: 0, // No retries for blockchain tests (non-deterministic)

  // Number of workers (run tests in parallel)
  workers: 1, // Run sequentially for blockchain tests

  // Reporter configuration
  reporter: [
    ['html', { outputFolder: 'tests/playwright-report' }],
    ['list'],
    ['json', { outputFile: 'tests/playwright-results.json' }]
  ],

  // Shared settings for all projects
  use: {
    // Base URL for the dummy UI
    baseURL: 'http://localhost:8080',

    // Browser options
    headless: false, // Run in headed mode to see MetaMask interactions

    // Slow down operations for visibility
    slowMo: 500, // 500ms delay between actions

    // Screenshot on failure
    screenshot: 'only-on-failure',

    // Video recording
    video: 'retain-on-failure',

    // Trace recording
    trace: 'on-first-retry',

    // Viewport size
    viewport: { width: 1280, height: 720 },

    // Context options
    contextOptions: {
      // Accept all permissions (for MetaMask)
      permissions: ['clipboard-read', 'clipboard-write']
    }
  },

  // Projects for different browsers
  projects: [
    {
      name: 'chromium-with-extension',
      use: {
        ...devices['Desktop Chrome'],
        // This will be overridden in tests to load MetaMask extension
        launchOptions: {
          // Placeholder - will be set in test fixtures
        }
      }
    }
  ],

  // Web server configuration (for dummy UI)
  webServer: {
    command: 'cd dummy-ui && python3 -m http.server 8080',
    port: 8080,
    timeout: 120000, // 2 minutes to start
    reuseExistingServer: true,
    stdout: 'ignore',
    stderr: 'pipe'
  }
});
