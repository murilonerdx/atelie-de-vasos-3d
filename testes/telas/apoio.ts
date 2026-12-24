import { test as base, expect, type Page } from '@playwright/test';
import { DONO } from './dono.ts';

/** Todo teste falha se a página der erro no console. */
export const test = base.extend<{ semErros: undefined }>({
  semErros: [
    async ({ page }, usar) => {
      const erros: string[] = [];
      page.on('pageerror', (e) => erros.push(e.message));
      page.on('console', (m) => {
        // Respostas 4xx esperadas (código inexistente, por exemplo) também aparecem no console.
        if (m.type() === 'error' && !m.text().includes('Failed to load resource'))
          erros.push(m.text());
      });
      await usar(undefined);
      expect(erros).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const foto = async (page: Page, nome: string, inteira = true) => {
  if (!process.env.FOTOS) return;
  const largura = page.viewportSize()?.width;
  await page.screenshot({ path: `${process.env.FOTOS}/${nome}-${largura}.png`, fullPage: inteira });
};

export async function semRolagemLateral(page: Page) {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra, page.url()).toBe(0);
}

/** Botões, links de menu e campos precisam de 44 px de toque. */
export async function alvosDeToque(page: Page) {
  const pequenos = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, select, summary, nav a, input, textarea')]
      .filter((e) => e.offsetParent && !e.closest('label') && !e.classList.contains('sr-only'))
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 1 && (r.height < 43.5 || r.width < 43.5))
      .map(({ e, r }) => `${e.outerHTML.slice(0, 90)} ${r.width}x${r.height}`),
  );
  expect(pequenos, page.url()).toEqual([]);
}

export async function entrar(page: Page) {
  await page.goto('/entrar');
  await page.getByLabel('E-mail').fill(DONO.email);
  await page.getByLabel('Senha').fill(DONO.senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Para fazer hoje' })).toBeVisible();
}
