import { strFromU8, unzipSync, unzlibSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { fazerBackup, restaurarBackup } from '../src/backup.ts';
import { abrirLoja, apagar, pastaTemporaria } from './apoio.ts';

/** Texto escrito nas páginas do PDF: os trechos vêm compactados e em hexadecimal. */
function textoDoPdf(pdf: Uint8Array) {
  const bruto = strFromU8(pdf, true);
  let texto = '';
  for (const m of bruto.matchAll(/stream\r?\n/g)) {
    const inicio = m.index + m[0].length;
    const fim = bruto.indexOf('endstream', inicio);
    try {
      const pagina = strFromU8(unzlibSync(pdf.subarray(inicio, fim)), true);
      for (const [, hex] of pagina.matchAll(/<([0-9A-F]+)> Tj/g))
        texto += `${Buffer.from(hex as string, 'hex').toString('latin1')}\n`;
    } catch {
      // Imagem ou fonte: não é texto.
    }
  }
  return texto;
}

let loja: Awaited<ReturnType<typeof abrirLoja>>;
beforeEach(async () => {
  loja = await abrirLoja();
});
afterEach(() => loja.fechar());

const PRECOS = {
  fornecedorCentavosPorGrama: 18,
  fornecedorMinimoCentavos: 0,
  freteCentavos: 600,
  embalagemCentavos: 300,
  acabamentoMinutos: 15,
  valorHoraCentavos: 2400,
  plantaCentavos: 0,
  reservaPct: 5,
  margemPct: 40,
  taxasPct: 5,
};
const PIX = { pixChave: '529.982.247-25', pixNome: 'Dono de Teste', pixCidade: 'Recife' };
const cliente = {
  nome: 'Marilda Quaresma',
  whatsapp: '(81) 99876-5432',
  endereco: 'Rua das Acácias, 77',
  observacoes: 'Presente para Benedita',
};
const item = { vaso: {}, cor: 'Terracota', material: 'PETG', quantidade: 2 };
const comprar = async (x: object = {}) => {
  const r = await loja.pedir('POST', '/api/pedidos', { ...cliente, itens: [item], ...x });
  return r;
};
const aprovar = async (id: string, precoCentavos: number | null = null) => {
  const p = (await loja.pedir('GET', `/api/painel/pedidos/${id}`)).corpo;
  return loja.pedir('POST', `/api/painel/pedidos/${id}/aprovar`, {
    prazo: '2027-01-20',
    itens: p.itens.map((i: { id: string; custos: object }) => ({
      id: i.id,
      custos: i.custos,
      precoCentavos,
    })),
  });
};
const mudar = (id: string, para: string, nota = '') =>
  loja.pedir('POST', `/api/painel/pedidos/${id}/situacao`, { para, nota });

describe('acesso', () => {
  test('o painel inteiro exige login', async () => {
    for (const rota of ['tarefas', 'pedidos', 'configuracoes', 'vasos', 'fornecedores'])
      expect((await loja.pedir('GET', `/api/painel/${rota}`)).codigo).toBe(401);
    expect((await loja.pedir('POST', '/api/painel/pacote-avulso', item)).codigo).toBe(401);
  });

  test('conta só com o código, uma vez, e sem cadastro aberto', async () => {
    const conta = { nome: 'Invasor', email: 'x@exemplo.test', senha: 'senha-de-teste-2' };
    const errado = await loja.pedir('POST', '/api/instalacao', {
      ...conta,
      codigo: 'a'.repeat(12),
    });
    expect(errado.codigo).toBe(403);
    expect((await loja.entrar()).codigo).toBe(200);
    const denovo = await loja.pedir('POST', '/api/instalacao', {
      ...conta,
      codigo: loja.codigoInstalacao,
    });
    expect(denovo.codigo).toBe(409);
    const cadastro = await loja.pedir('POST', '/api/auth/sign-up/email', {
      name: 'Invasor',
      email: conta.email,
      password: conta.senha,
    });
    expect(cadastro.codigo).toBeGreaterThanOrEqual(400);
    expect((await loja.pedir('GET', '/api/painel/tarefas')).codigo).toBe(200);
  });

  test('senha errada não entra', async () => {
    await loja.entrar();
    loja.sair();
    const r = await loja.pedir('POST', '/api/auth/sign-in/email', {
      email: 'dono@exemplo.test',
      password: 'senha-errada-99',
    });
    expect(r.codigo).toBe(401);
  });
});

describe('preço', () => {
  const consultar = () => loja.pedir('POST', '/api/preco', { vaso: {}, material: 'PETG' });

  test('o cliente só vê preço depois que o dono confere os valores', async () => {
    expect((await consultar()).corpo.precoCentavos).toBeNull();
    await loja.entrar();
    const { fornecedorCentavosPorGrama: _, ...resto } = PRECOS;
    await loja.pedir('PUT', '/api/painel/configuracoes', resto);
    expect((await consultar()).corpo.precoCentavos).toBeNull();
    await loja.pedir('PUT', '/api/painel/configuracoes', PRECOS);
    const { corpo } = await consultar();
    expect(corpo.precoCentavos % 100).toBe(90);
    expect(Object.keys(corpo)).toEqual(['precoCentavos']);
  });

  test('recusa margem impossível e Pix incompleto', async () => {
    await loja.entrar();
    const salvar = (x: object) => loja.pedir('PUT', '/api/painel/configuracoes', x);
    expect((await salvar({ margemPct: 96 })).codigo).toBe(400);
    expect((await salvar({ pixChave: '11987654321' })).codigo).toBe(400);
    expect((await salvar(PIX)).codigo).toBe(200);
  });
});

describe('pedido', () => {
  test('vai do começo ao fim, com custos congelados e pacote sem dados do cliente', async () => {
    await loja.entrar();
    await loja.pedir('PUT', '/api/painel/configuracoes', { ...PRECOS, ...PIX });
    const { codigo, corpo } = await comprar();
    expect(codigo).toBe(201);
    expect(corpo.codigo).toMatch(/^PED-[2-9A-Z]{6}$/);
    const publico = () => loja.pedir('GET', `/api/pedidos/${corpo.codigo}`);
    expect((await publico()).corpo).toMatchObject({
      situacao: 'novo',
      totalCentavos: null,
      pix: null,
    });

    const [resumo] = (await loja.pedir('GET', '/api/painel/pedidos')).corpo;
    const id = resumo.id as string;
    expect((await loja.pedir('POST', `/api/painel/pedidos/${id}/pacote`)).codigo).toBe(409);
    expect((await mudar(id, 'aprovado')).codigo).toBe(409);
    expect((await aprovar(id)).codigo).toBe(200);

    const aprovado = (await publico()).corpo;
    expect(aprovado.situacao).toBe('aprovado');
    expect(aprovado.totalCentavos).toBe(aprovado.itens[0].precoCentavos * 2);
    expect(aprovado.pix.copiaECola).toContain((aprovado.totalCentavos / 100).toFixed(2));
    const texto = JSON.stringify(aprovado);
    for (const segredo of ['custos', 'margem', 'Marilda', '99876', 'Acácias', 'fornecedor'])
      expect(texto).not.toContain(segredo);

    // Mudar a tabela depois não muda o pedido.
    await loja.pedir('PUT', '/api/painel/configuracoes', { margemPct: 10 });
    const depois = (await loja.pedir('GET', `/api/painel/pedidos/${id}`)).corpo;
    expect(depois.totalCentavos).toBe(aprovado.totalCentavos);
    expect(depois.itens[0].custos.margemPct).toBe(40);

    expect((await mudar(id, 'pago')).codigo).toBe(200);
    expect((await mudar(id, 'enviado_ao_fornecedor')).codigo).toBe(409); // sem pacote
    const v1 = (await loja.pedir('POST', `/api/painel/pedidos/${id}/pacote`)).corpo;
    const v2 = (await loja.pedir('POST', `/api/painel/pedidos/${id}/pacote`)).corpo;
    expect([v1.versao, v2.versao]).toEqual([1, 2]);
    expect(v2.mensagem).toContain('descarte a v1');

    const raiz = `${corpo.codigo}-v1`;
    const zip = await loja.pedir('GET', `/api/painel/pacotes/${v1.id}/arquivo`);
    const arquivos = unzipSync(new Uint8Array(zip.bruto));
    expect(Object.keys(arquivos).sort()).toEqual(
      [
        'LEIA-ME.txt',
        ...[
          'ficha-tecnica.pdf',
          'pratinho.3mf',
          'pratinho.stl',
          'previa.png',
          'vaso.3mf',
          'vaso.stl',
        ].map((n) => `${raiz}_${n}`),
      ].sort(),
    );
    const tudo =
      Object.entries(arquivos)
        .map(([n, d]) =>
          n.endsWith('.3mf')
            ? Object.values(unzipSync(d))
                .map((x) => strFromU8(x, true))
                .join()
            : strFromU8(d, true),
        )
        .join() + strFromU8(arquivos['LEIA-ME.txt'] as Uint8Array);
    const ficha = textoDoPdf(arquivos[`${raiz}_ficha-tecnica.pdf`] as Uint8Array);
    for (const certo of [corpo.codigo, 'versão 1', 'Terracota', 'PETG', 'Suportes: NÃO'])
      expect(ficha).toContain(certo);
    for (const pessoal of ['Marilda', 'Quaresma', '99876-5432', '998765432', 'Benedita', 'Rua das'])
      expect([pessoal, (tudo + ficha).includes(pessoal)]).toEqual([pessoal, false]);
    expect(strFromU8(arquivos['LEIA-ME.txt'] as Uint8Array)).toContain(corpo.codigo);

    for (const s of ['enviado_ao_fornecedor', 'impresso', 'acabamento', 'pronto', 'entregue'])
      expect([s, (await mudar(id, s)).codigo]).toEqual([s, 200]);
    const fim = (await loja.pedir('GET', `/api/painel/pedidos/${id}`)).corpo;
    expect(fim.eventos.map((e: { para: string }) => e.para)).toEqual([
      'novo',
      'em_analise',
      'aprovado',
      'pago',
      'enviado_ao_fornecedor',
      'impresso',
      'acabamento',
      'pronto',
      'entregue',
    ]);
  });

  test('o preço enviado pela tela do cliente é recusado', async () => {
    expect((await comprar({ totalCentavos: 1 })).codigo).toBe(400);
    expect((await comprar({ itens: [{ ...item, precoCentavos: 1 }] })).codigo).toBe(400);
  });

  test('recusa vaso reprovado, cor inexistente e quantidade zero', async () => {
    const aberto = { alturaMm: 40, diametroBaseMm: 60, diametroTopoMm: 160, barrigaMm: 0 };
    const r = await comprar({ itens: [{ ...item, vaso: aberto }] });
    expect(r.codigo).toBe(400);
    expect(r.corpo.mensagem).toContain('não pode ser impresso');
    expect((await comprar({ itens: [{ ...item, cor: 'Rosa' }] })).codigo).toBe(400);
    expect((await comprar({ itens: [{ ...item, quantidade: 0 }] })).codigo).toBe(400);
    expect((await comprar({ itens: [{ ...item, material: 'ASA' }] })).codigo).toBe(400);
  });

  test('o artesão pode definir o preço, e cancelar depois do envio pede nota', async () => {
    await loja.entrar();
    await comprar();
    const id = (await loja.pedir('GET', '/api/painel/pedidos')).corpo[0].id;
    expect((await aprovar(id, 10000)).codigo).toBe(200);
    expect((await loja.pedir('GET', `/api/painel/pedidos/${id}`)).corpo.totalCentavos).toBe(20000);
    await mudar(id, 'pago');
    await loja.pedir('POST', `/api/painel/pedidos/${id}/pacote`);
    await mudar(id, 'enviado_ao_fornecedor');
    expect((await mudar(id, 'cancelado')).codigo).toBe(409);
    expect((await mudar(id, 'cancelado', 'Peça quebrou')).codigo).toBe(200);
  });

  test('exporta e apaga os dados do cliente em todos os pedidos dele', async () => {
    await loja.entrar();
    await comprar();
    await comprar({ whatsapp: '+55 81 99876-5432' });
    const [{ id }, outro] = (await loja.pedir('GET', '/api/painel/pedidos')).corpo;
    await mudar(outro.id, 'cancelado');
    const { clienteId } = (await loja.pedir('GET', `/api/painel/pedidos/${id}`)).corpo;
    const exp = (await loja.pedir('GET', `/api/painel/clientes/${clienteId}/exportar`)).corpo;
    expect(exp.cadastros[0].nome).toBe(cliente.nome);
    expect(exp.pedidos).toHaveLength(2);
    expect((await loja.pedir('DELETE', `/api/painel/clientes/${clienteId}`)).codigo).toBe(409);
    await mudar(id, 'cancelado');
    expect((await loja.pedir('DELETE', `/api/painel/clientes/${clienteId}`)).codigo).toBe(200);
    const ver = async (i: string) =>
      JSON.stringify((await loja.pedir('GET', `/api/painel/pedidos/${i}`)).corpo);
    const p = (await ver(id)) + (await ver(outro.id));
    for (const x of ['Marilda', '99876', 'Acácias', 'Benedita']) expect(p).not.toContain(x);
  });
});

test('duas gerações ao mesmo tempo criam duas versões', async () => {
  await loja.entrar();
  await comprar();
  const { id } = (await loja.pedir('GET', '/api/painel/pedidos')).corpo[0];
  await aprovar(id, 9000);
  const gerar = () => loja.pedir('POST', `/api/painel/pedidos/${id}/pacote`);
  const [a, b] = await Promise.all([gerar(), gerar()]);
  expect([a.corpo.versao, b.corpo.versao].sort()).toEqual([1, 2]);
});

test('vitrine esconde o vaso que deixou de caber na impressora', async () => {
  await loja.entrar();
  await loja.pedir('POST', '/api/painel/vasos', { nome: 'V', parametros: {}, publicado: true });
  expect((await loja.pedir('GET', '/api/vitrine')).corpo).toHaveLength(1);
  await loja.pedir('POST', '/api/painel/fornecedores', {
    nome: 'Pequena',
    whatsapp: '',
    areaUtil: { larguraMm: 90, profundidadeMm: 90, alturaMm: 90 },
    materiais: ['PETG'],
    bicoMm: 0.4,
  });
  expect((await loja.pedir('GET', '/api/vitrine')).corpo).toHaveLength(0);
  expect((await loja.pedir('GET', '/api/painel/vasos')).corpo[0].resultado).toBe('reprovado');
});

test('mensagens de limite são em português simples', async () => {
  await loja.entrar();
  const r = await loja.pedir('PUT', '/api/painel/configuracoes', { margemPct: 120 });
  expect(r.corpo).toMatchObject({
    mensagem: 'Use 99 ou menos.',
    campos: { margemPct: 'Use 99 ou menos.' },
  });
});

test('vitrine mostra só o publicado, e vaso reprovado não entra', async () => {
  await loja.entrar();
  const criar = (x: object) =>
    loja.pedir('POST', '/api/painel/vasos', { nome: 'V', parametros: {}, ...x });
  const a = (await criar({ publicado: true })).corpo;
  const b = (await criar({})).corpo;
  const ruim = { alturaMm: 40, diametroBaseMm: 60, diametroTopoMm: 160, barrigaMm: 0 };
  expect((await criar({ parametros: ruim, publicado: true })).codigo).toBe(409);
  loja.sair();
  const lista = (await loja.pedir('GET', '/api/vitrine')).corpo;
  expect(lista.map((v: { id: string }) => v.id)).toEqual([a.id]);
  const png = await loja.pedir('GET', `/api/vitrine/${a.id}/imagem.png`);
  expect(png.bruto.subarray(1, 4).toString()).toBe('PNG');
  expect((await loja.pedir('GET', `/api/vitrine/${b.id}/imagem.png`)).codigo).toBe(404);
});

test('um fornecedor padrão define a área e os materiais', async () => {
  await loja.entrar();
  const f = {
    nome: 'Gráfica 3D',
    whatsapp: '',
    areaUtil: { larguraMm: 90, profundidadeMm: 90, alturaMm: 90 },
    materiais: ['ASA'],
    bicoMm: 0.4,
  };
  await loja.pedir('POST', '/api/painel/fornecedores', f);
  expect((await loja.pedir('GET', '/api/loja')).corpo).toMatchObject({ materiais: ['ASA'] });
  expect((await comprar({ itens: [{ ...item, material: 'ASA' }] })).codigo).toBe(400); // não cabe
  const g = (
    await loja.pedir('POST', '/api/painel/fornecedores', { ...f, nome: 'B', padrao: true })
  ).corpo;
  const lista = (await loja.pedir('GET', '/api/painel/fornecedores')).corpo;
  expect(
    lista.filter((x: { padrao: boolean }) => x.padrao).map((x: { id: string }) => x.id),
  ).toEqual([g.id]);
});

test('o backup restaurado em outra pasta abre com os mesmos pedidos', async () => {
  await comprar();
  const outra = pastaTemporaria();
  const { destino, pedidos } = await fazerBackup(loja.pasta, `${outra}/backups`);
  expect(pedidos).toBe(1);
  expect(restaurarBackup(destino, `${outra}/novo`)).toBe(1);
  expect(() => restaurarBackup(destino, `${outra}/novo`)).toThrow('não está vazia');
  apagar(outra);
});
