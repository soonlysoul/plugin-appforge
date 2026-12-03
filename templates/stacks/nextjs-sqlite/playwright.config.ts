import { defineConfig, devices } from '@playwright/test';

// Les tests démarrent eux-mêmes l'application (webServer) sur un port à part,
// avec une base de données réservée aux tests : ils ne touchent jamais aux vraies données.
const PORT = Number(process.env.PORT_TESTS ?? 3210);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'off', locale: 'fr-FR' },
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { DATABASE_FILE: './data/tests.db' },
    stdout: 'ignore',
    stderr: 'pipe',
  },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
