import { alvosDeToque, expect, foto, semRolagemLateral, test } from './apoio.ts';

const abrirAba = async (page: import('@playwright/test').Page, nome: string) => {
  if (await page.getByRole('tablist').count()) {
    // No celular, os ajustes finos ficam juntos.
    const fino = ['Forma', 'Textura', 'Furo e pratinho'].includes(nome);
    await page.getByRole('tab', { name: fino ? 'Detalhes' : nome }).click();
  } else {
    const grupo = page.locator('details', { has: page.locator('summary', { hasText: nome }) });
    if (!(await grupo.evaluate((d: HTMLDetailsElement) => d.open)))
      await grupo.locator('summary').click();
  }
};

test('cria um vaso, corta ao meio, desfaz e pede', async ({ page }) => {
  await page.goto('/criar');
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  await expect(page.getByText(/R\$\s\d+,90/)).toBeVisible();
  await semRolagemLateral(page);
  await alvosDeToque(page);
  await page.waitForTimeout(1500);
  await foto(page, 'editor', false);

  await abrirAba(page, 'Tamanho');
  const altura = page.getByLabel('Altura, digitar o valor');
  await altura.fill('140');
  await altura.press('Enter');
  await expect(page.getByText('140 mm de altura')).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(altura).toHaveValue('100');
  await page.getByRole('button', { name: 'Refazer' }).click();
  await expect(altura).toHaveValue('140');

  const deslizante = page.getByRole('slider', { name: 'Altura' });
  await deslizante.focus();
  await deslizante.press('ArrowRight');
  await expect(altura).toHaveValue('141');

  const ver = page.locator('summary', { hasText: 'Ver' });
  if (await ver.count()) await ver.click();
  await page.getByRole('button', { name: 'Cortar ao meio' }).click();
  if (await ver.count()) await ver.click();
  await page.waitForTimeout(1200);
  await foto(page, 'editor-cortado', false);

  for (const nome of ['Forma', 'Textura', 'Furo e pratinho', 'Cor e material']) {
    await abrirAba(page, nome);
    await semRolagemLateral(page);
    await alvosDeToque(page);
  }
  await foto(page, 'editor-cor', false);
  await page.getByText('Grafite').click();
  await page.getByRole('button', { name: 'Pedir', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pedir vaso' })).toBeVisible();
  await expect(page.getByText('Grafite, PETG, com pratinho')).toBeVisible();
});

test('vaso reprovado não pode ser pedido, e um botão resolve', async ({ page }) => {
  await page.goto('/criar');
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  await abrirAba(page, 'Tamanho');
  const altura = page.getByLabel('Altura, digitar o valor');
  await altura.fill('50');
  await altura.press('Enter');
  const borda = page.getByLabel('Borda, digitar o valor');
  await borda.fill('170');
  await borda.press('Enter');
  await expect(page.getByText('Precisa de ajuste')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pedir', exact: true })).toBeDisabled();
  await foto(page, 'editor-reprovado', false);
  for (let i = 0; i < 4; i++) {
    if (await page.getByText('Precisa de ajuste').isHidden()) break;
    await page.getByRole('alert').getByRole('button').first().click();
    await page.waitForTimeout(1500);
  }
  await expect(page.getByRole('button', { name: 'Pedir', exact: true })).toBeEnabled();
});

test('descrever cria três opções e ajusta a escolhida', async ({ page }) => {
  await page.goto('/criar');
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  if (await page.getByRole('tablist').count())
    await page.getByRole('tab', { name: 'Descrever' }).click();
  await page.getByLabel('Descreva o vaso').fill('baixo e torcido, para suculenta');
  await page.getByRole('button', { name: 'Criar 3 opções' }).click();
  const opcoes = page.locator('form li button');
  await expect(opcoes).toHaveCount(3);
  await opcoes.nth(1).click();
  await expect(opcoes.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1500);
  await foto(page, 'editor-opcoes', false);
  await page.getByLabel('Descreva o vaso').fill('com 12 cm de altura');
  await page.getByRole('button', { name: 'Ajustar este' }).click();
  await expect(page.getByText('120 mm de altura')).toBeVisible();
});

test('sem 3D no aparelho, mostra uma imagem e mantém os controles', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string) {
      return tipo.startsWith('webgl') ? null : original.call(this, tipo as '2d');
    } as typeof original;
  });
  await page.goto('/criar');
  await expect(page.getByAltText('Seu vaso visto de frente')).toBeVisible();
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  await foto(page, 'editor-sem-3d', false);
});

test('escolhe o gatinho, põe um nome e pede', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await semRolagemLateral(page);
  await alvosDeToque(page);
  await page.waitForTimeout(800);
  await foto(page, 'inicio');
  await page.goto('/criar');
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  await page.getByRole('button', { name: 'Gatinho sentado' }).click();
  await expect(page.getByRole('button', { name: 'Gatinho sentado' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText('166 mm de altura')).toBeVisible();
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  await page.waitForTimeout(1500);
  await foto(page, 'editor-gatinho', false);
  await abrirAba(page, 'Símbolos');
  await page.getByRole('button', { name: 'Flor de lótus' }).click();
  await page.waitForTimeout(2500);
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  await foto(page, 'editor-simbolo', false);
  await page.getByRole('button', { name: 'Tirar o símbolo' }).click();
  await abrirAba(page, 'Nome e logo');
  await semRolagemLateral(page);
  await alvosDeToque(page);
  await page.getByLabel('Nome em relevo').fill('Mimi ♥');
  await page.waitForTimeout(2500);
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  await foto(page, 'editor-nome', false);
  await abrirAba(page, 'Furo e pratinho');
  await expect(page.getByText('A água atravessa o corpo')).toBeVisible();
  await page.getByRole('button', { name: 'Pedir', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pedir vaso' })).toBeVisible();
  await expect(page.getByText('com pratinho')).toBeHidden();
  await foto(page, 'pedir-gatinho');
});
