import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { unzipSync } from 'fflate';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { abrirBanco } from '../src/banco/index.ts';
import { criarMcp } from '../src/mcp.ts';

const pasta = mkdtempSync(join(tmpdir(), 'atelie-mcp-'));
const { db, sqlite } = abrirBanco(pasta);
const cliente = new Client({ name: 'teste', version: '1' });

type Parte = { type: string; text: string; data: string };
const chamar = async (name: string, args: object = {}) => {
  const r = await cliente.callTool({ name, arguments: { ...args } });
  const partes = r.content as Parte[];
  const textos = partes.filter((p) => p.type === 'text').map((p) => p.text);
  return { erro: r.isError === true, textos, imagens: partes.filter((p) => p.type === 'image') };
};
const ler = (texto?: string) => JSON.parse(texto ?? 'null');

beforeAll(async () => {
  const [a, b] = InMemoryTransport.createLinkedPair();
  await criarMcp(db, pasta).connect(a);
  await cliente.connect(b);
});
afterAll(async () => {
  await cliente.close();
  sqlite.close();
  rmSync(pasta, { recursive: true, force: true });
});

test('mostra modelos, cores e os campos do vaso', async () => {
  const { textos } = await chamar('ver_opcoes');
  expect(ler(textos[0]).cores.length).toBeGreaterThan(10);
  expect(ler(textos[1]).campos_do_vaso.properties).toHaveProperty('alturaMm');
});

test('desenha, muda, salva e gera os arquivos', async () => {
  const um = await chamar('desenhar_vaso', { base: 'coracoes', cor: 'terracota' });
  expect(um.imagens).toHaveLength(1);
  const primeiro = ler(um.textos[0]);
  expect(primeiro).toMatchObject({ resultado: 'aprovado', cor: 'Terracota' });

  const dois = ler(
    (await chamar('desenhar_vaso', { base: primeiro.rascunho, mudancas: { alturaMm: 120 } }))
      .textos[0],
  );
  expect(dois.rascunho).not.toBe(primeiro.rascunho);
  expect(dois.medidas.alturaMm).toBeCloseTo(120, 0);

  await chamar('salvar_vaso', { rascunho: dois.rascunho, nome: 'Corações altos' });
  const salvos = ler((await chamar('listar_vasos')).textos[0]);
  expect(salvos).toMatchObject([{ nome: 'Corações altos', na_loja: false }]);

  const { arquivo } = ler((await chamar('gerar_arquivos', { rascunho: salvos[0].id })).textos[0]);
  expect(existsSync(arquivo)).toBe(true);
  const nomes = Object.keys(unzipSync(readFileSync(arquivo)));
  expect(nomes.some((n) => n.endsWith('_vaso.3mf'))).toBe(true);
});

test('o nome não cobre o rosto', async () => {
  const mudancas = { nome: { texto: 'Luna' } };
  const nome = async (base: string) =>
    ler((await chamar('desenhar_vaso', { base, mudancas })).textos[0]).nome_gravado;
  expect(await nome('ursinho')).toBe('Luna (atrás)');
  expect(await nome('onda')).toBe('Luna (na frente)');
});

test('inventa só vasos aprovados e ramifica', async () => {
  const r = await chamar('inventar_vasos', { estetica: 'mistico', quantos: 2, semente: 5 });
  expect(r.imagens.length).toBeGreaterThan(0);
  for (const t of r.textos) expect(ler(t).resultado).toBe('aprovado');
  const ramo = await chamar('inventar_vasos', { ramificar: ler(r.textos[0]).rascunho, quantos: 1 });
  expect(ler(ramo.textos[0]).resultado).toBe('aprovado');
});

test('faz a caixa pelo tamanho do vaso', async () => {
  const r = await chamar('criar_caixa', { tamanho: '12 por 15 cm' });
  expect(r.erro).toBe(false);
  const arquivos = Object.values(ler(r.textos[0])).filter(
    (x): x is string => typeof x === 'string' && /\.(pdf|svg)$/.test(x),
  );
  expect(arquivos).toHaveLength(2);
  for (const a of arquivos) expect(existsSync(a)).toBe(true);
});

test('recusa cor inexistente, medida absurda e publicação de vaso reprovado', async () => {
  expect((await chamar('desenhar_vaso', { cor: 'Invisível' })).erro).toBe(true);
  expect((await chamar('desenhar_vaso', { mudancas: { alturaMm: 9999 } })).erro).toBe(true);
  const ruim = ler(
    (
      await chamar('desenhar_vaso', {
        mudancas: { alturaMm: 60, diametroBaseMm: 50, diametroTopoMm: 200 },
      })
    ).textos[0],
  );
  expect(ruim.resultado).toBe('reprovado');
  expect((await chamar('salvar_vaso', { rascunho: ruim.rascunho, publicar: true })).erro).toBe(
    true,
  );
  expect((await chamar('gerar_arquivos', { rascunho: ruim.rascunho })).erro).toBe(true);
});

test('lista de pedidos não traz dados de cliente', async () => {
  const { tools } = await cliente.listTools();
  expect(tools.map((t) => t.name)).not.toContain('aprovar_pedido');
  expect((await chamar('listar_pedidos')).textos[0]).toBe('[]');
});
