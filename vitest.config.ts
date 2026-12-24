import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'geometria',
          include: ['pacotes/nucleo/testes/**/*.test.ts'],
          testTimeout: 20_000,
        },
      },
      { test: { name: 'contratos', include: ['pacotes/contratos/testes/**/*.test.ts'] } },
      {
        test: {
          name: 'servidor',
          include: ['aplicativos/servidor/testes/**/*.test.ts'],
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
      {
        test: { name: 'hooks', include: ['testes/hooks/**/*.test.ts'], testTimeout: 30_000 },
      },
    ],
  },
});
