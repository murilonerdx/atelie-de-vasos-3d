import { defineConfig } from '@playwright/test';

// Usa o navegador já instalado, sem baixar outro. Troque com a variável NAVEGADOR (ex.: chrome).
const channel = process.env.NAVEGADOR ?? 'msedge';

export default defineConfig({
  testDir: 'testes/telas',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  use: { baseURL: 'http://localhost:3100', channel, locale: 'pt-BR', trace: 'retain-on-failure' },
  projects: [
    { name: 'celular', use: { viewport: { width: 360, height: 740 }, hasTouch: true } },
    { name: 'computador', use: { viewport: { width: 1440, height: 900 } } },
  ],
  // O programa completo, com o site já construído e uma pasta de dados descartável.
  webServer: {
    command: 'node testes/telas/loja-de-teste.ts',
    url: 'http://localhost:3100/api/saude',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
