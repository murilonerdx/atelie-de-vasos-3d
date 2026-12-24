import { readFile } from 'node:fs/promises';
import { alvosDeToque, entrar, expect, foto, semRolagemLateral, test } from './apoio.ts';

test('da vitrine à entrega', async ({ page, isMobile: _ }, info) => {
  test.setTimeout(240_000);
  const cliente = `Marilda ${info.project.name}`;
  await page.goto('/');
  await page.getByRole('img', { name: 'Vaso Concha' }).scrollIntoViewIfNeeded();
  await page.waitForLoadState('networkidle');
  await semRolagemLateral(page);
  await alvosDeToque(page);
  await foto(page, 'vitrine');
  await page.getByRole('button', { name: 'Personalizar' }).first().click();
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  await page.getByRole('button', { name: 'Pedir', exact: true }).click();

  // Campos vazios são apontados, e o foco vai para o primeiro.
  await page.getByRole('button', { name: 'Enviar pedido' }).click();
  await expect(page.getByText('Escreva seu nome')).toBeVisible();
  await expect(page.getByLabel('Seu nome')).toBeFocused();
  await foto(page, 'pedir-erro');
  await page.getByLabel('Seu nome').fill(cliente);
  await page.getByLabel('WhatsApp com DDD').fill('(81) 99876-5432');
  await page.getByRole('button', { name: 'Aumentar' }).click();
  await semRolagemLateral(page);
  await alvosDeToque(page);
  await page.getByRole('button', { name: 'Enviar pedido' }).click();

  await expect(page.getByText('Pedido enviado. Guarde o código')).toBeVisible();
  const codigo = /PED-\w{6}/.exec(page.url())?.[0] ?? '';
  expect(codigo).not.toBe('');
  await page.waitForLoadState('networkidle');
  await foto(page, 'acompanhar-novo');

  await page.goto('/painel');
  await expect(page.getByRole('heading', { name: 'Entrar no ateliê' })).toBeVisible();
  await entrar(page);
  await foto(page, 'painel');
  await page.getByRole('link', { name: /sua aprovação/ }).click();
  await page.getByRole('link', { name: new RegExp(codigo) }).click();
  await expect(page.getByRole('heading', { name: `Pedido ${codigo}` })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await semRolagemLateral(page);
  await alvosDeToque(page);
  await foto(page, 'pedido-aprovar');
  await page.getByLabel('Prazo').fill('2030-01-20');
  await page.getByRole('button', { name: 'Aprovar pedido' }).click();
  await expect(page.getByText('Pedido aprovado. O preço ficou guardado')).toBeVisible();

  // O cliente paga.
  await page.goto('/acompanhar');
  await page.getByLabel('Código do pedido').fill(codigo.toLowerCase());
  await page.getByRole('button', { name: 'Ver pedido' }).click();
  await expect(page.getByAltText('QR Code do Pix')).toBeVisible();
  await expect(page.getByLabel('Pix copia e cola')).toHaveValue(/^000201.*6304[0-9A-F]{4}$/);
  await page.waitForLoadState('networkidle');
  await semRolagemLateral(page);
  await foto(page, 'acompanhar-pix');

  await page.goto('/painel/pedidos');
  await page.getByRole('link', { name: new RegExp(codigo) }).click();
  await page.getByRole('button', { name: 'Recebi o pagamento' }).click();
  await expect(page.getByRole('button', { name: 'Já enviei para impressão' })).toBeDisabled();
  await page.getByRole('button', { name: 'Gerar arquivos para impressão' }).click();
  const baixar = page.getByRole('button', { name: `Baixar ${codigo}-v1.zip` });
  await expect(baixar).toBeVisible({ timeout: 30_000 });
  const [arquivo] = await Promise.all([page.waitForEvent('download'), baixar.click()]);
  expect(arquivo.suggestedFilename()).toBe(`${codigo}-v1.zip`);
  expect((await readFile(await arquivo.path())).subarray(0, 2).toString()).toBe('PK');
  await foto(page, 'pedido-arquivos');
  for (const passo of [
    'Já enviei para impressão',
    'As peças chegaram',
    'Começar o acabamento',
    'Terminei o acabamento',
    'Entreguei ao cliente',
  ])
    await page.getByRole('button', { name: passo }).click();
  await expect(page.getByText('Entregue', { exact: true }).first()).toBeVisible();
});

test('código inexistente e página inexistente explicam o que fazer', async ({ page }) => {
  await page.goto('/acompanhar/PED-AAAAAA');
  await expect(page.getByText('Não achamos esse código')).toBeVisible();
  await page.goto('/nada-aqui');
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
});

test('salva um vaso, publica e muda as configurações', async ({ page }, info) => {
  await entrar(page);
  await page.goto('/criar');
  await expect(page.getByText('Pronto para imprimir')).toBeVisible();
  await semRolagemLateral(page);
  await page.getByRole('button', { name: 'Salvar' }).click();
  const nome = `Teste ${info.project.name}`;
  await page.getByLabel('Nome do vaso').fill(nome);
  await page.getByLabel('Mostrar na vitrine').check();
  await foto(page, 'editor-salvar', false);
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goto('/painel/vasos');
  await expect(page.getByRole('heading', { name: nome })).toBeVisible();
  await page.waitForLoadState('networkidle');
  await semRolagemLateral(page);
  await alvosDeToque(page);
  await foto(page, 'meus-vasos');
  await page.getByRole('button', { name: `Apagar ${nome}` }).click();
  await page.getByRole('button', { name: 'Apagar vaso' }).click();
  await expect(page.getByRole('heading', { name: nome })).toBeHidden();

  await page.goto('/painel/configuracoes');
  const hora = page.getByLabel('Valor da sua hora');
  await expect(hora).toHaveValue('24,00');
  await semRolagemLateral(page);
  await alvosDeToque(page);
  await hora.fill('30,50');
  await page.getByRole('button', { name: 'Salvar custos e preço' }).click();
  await expect(page.getByText('Salvo.')).toBeVisible();
  await page.reload();
  await expect(hora).toHaveValue('30,50');
  await hora.fill('24');
  await page.getByRole('button', { name: 'Salvar custos e preço' }).click();
  await expect(page.getByText('Salvo.')).toBeVisible();
  await page.getByLabel('Chave Pix').fill('11987654321');
  await page.getByRole('button', { name: 'Salvar pix' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Cadastrar quem imprime' }).click();
  await foto(page, 'configuracoes');
});
