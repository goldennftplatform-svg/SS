import { defineConfig, devices } from '@playwright/test'

const url = 'http://127.0.0.1:4352'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  use: { baseURL: url },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' },
    },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4352 --strictPort',
    url,
  },
})
