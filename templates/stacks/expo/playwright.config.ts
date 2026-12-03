import { defineConfig, devices } from '@playwright/test';

// L'application mobile est vérifiée dans sa version web (Expo), au format téléphone.
// Ce n'est pas l'application native : l'essai sur un vrai téléphone (Expo Go) reste nécessaire au jalon.
const PORT = Number(process.env.PORT_TESTS ?? 8210);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'off', locale: 'fr-FR' },
  webServer: {
    command: `npx expo start --web --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: { CI: '1', EXPO_NO_TELEMETRY: '1' },
    stdout: 'ignore',
    stderr: 'pipe',
  },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 7'] } }],
});
