import {
  calcularPreco,
  esquemaAjusteIA,
  esquemaCaixa,
  esquemaMaterial,
  esquemaNovoPedido,
  esquemaPedidoIA,
  esquemaVaso,
  type Material,
  type Vaso,
} from '@atelie/contratos';
import { asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import QRCode from 'qrcode';
import { z } from 'zod';
import { itens, pedidos, vasos } from '../banco/esquema.ts';
import type { Banco } from '../banco/index.ts';
import { ErroDeUso, naoEncontrado } from '../erros.ts';
import { ajustar, criarOpcoes } from '../ia/index.ts';
import type { Modelo } from '../ia/modelo.ts';
import { moldeEmPdf } from '../pacote/molde.ts';
import { gerarPix } from '../pix.ts';
import {
  areaUtil,
  custosSugeridos,
  lerConfiguracoes,
  materiaisDisponiveis,
} from '../servicos/configuracoes.ts';
import { imagemMontada, imagemPlantada, pesoTotal, resumir } from '../servicos/geometria.ts';
import { criarPedido } from '../servicos/pedidos.ts';

const limite = (max: number) => ({ config: { rateLimit: { max, timeWindow: '1 minute' } } });
const COR_PADRAO = '#b9623f';

/** Preço por unidade para o cliente, ou `null` enquanto houver valor de exemplo nas contas. */
export function precoPublico(db: Banco, vaso: Vaso, material: Material) {
  const { valores, precoConferido } = lerConfiguracoes(db);
  const { medidas, resultado } = resumir(vaso, areaUtil(db));
  if (!precoConferido || !medidas || resultado === 'reprovado') return null;
  return (
    calcularPreco(custosSugeridos(valores, pesoTotal(medidas, material))).precoCentavos || null
  );
}

/** Nada aqui devolve custo, margem ou dado de cliente. */
export function rotasPublicas(app: FastifyInstance, db: Banco, modelo: Modelo | null) {
  const corDe = (nome: string) => {
    const { cores } = lerConfiguracoes(db).valores;
    return (cores.find((c) => c.nome === nome) ?? cores[0])?.hex ?? COR_PADRAO;
  };

  app.get('/api/loja', async () => {
    const { valores } = lerConfiguracoes(db);
    return {
      nome: valores.nomeAtelie,
      whatsapp: valores.whatsapp,
      cores: valores.cores,
      materiais: materiaisDisponiveis(db),
      areaUtil: areaUtil(db),
    };
  });

  app.get('/api/vitrine', async () => {
    const material = materiaisDisponiveis(db).includes('PETG')
      ? 'PETG'
      : materiaisDisponiveis(db)[0];
    return (
      db
        .select()
        .from(vasos)
        .where(eq(vasos.publicado, true))
        .orderBy(asc(vasos.criadoEm))
        .all()
        // Uma impressora menor pode reprovar um vaso já publicado.
        .filter((v) => resumir(v.parametros, areaUtil(db)).resultado !== 'reprovado')
        .map((v) => ({
          id: v.id,
          nome: v.nome,
          cor: v.cor,
          vaso: v.parametros,
          precoCentavos: precoPublico(db, v.parametros, material as Material),
        }))
    );
  });

  app.get<{ Params: { id: string } }>('/api/vitrine/:id/imagem.png', async (req, reply) => {
    const v = db.select().from(vasos).where(eq(vasos.id, req.params.id)).get();
    if (!v?.publicado) throw naoEncontrado('Vaso');
    return reply
      .type('image/png')
      .header('cache-control', 'public, max-age=300')
      .send(imagemPlantada(v.parametros, corDe(v.cor), areaUtil(db)));
  });

  const esquemaPreco = z.strictObject({ vaso: esquemaVaso, material: esquemaMaterial });
  app.post('/api/preco', limite(40), async (req) => {
    const { vaso, material } = esquemaPreco.parse(req.body);
    return { precoCentavos: precoPublico(db, vaso, material) };
  });

  app.post('/api/ia/opcoes', limite(12), async (req) => {
    const { texto } = esquemaPedidoIA.parse(req.body);
    return criarOpcoes(modelo, texto, areaUtil(db));
  });
  app.post('/api/ia/ajuste', limite(20), async (req) => {
    const { texto, vaso } = esquemaAjusteIA.parse(req.body);
    return ajustar(modelo, texto, vaso);
  });

  app.post('/api/caixa/molde.pdf', limite(20), async (req, reply) =>
    reply
      .type('application/pdf')
      .header('content-disposition', 'attachment; filename="molde-da-caixa.pdf"')
      .send(Buffer.from(await moldeEmPdf(esquemaCaixa.parse(req.body)))),
  );

  app.post('/api/pedidos', limite(6), async (req, reply) => {
    const pedido = criarPedido(db, esquemaNovoPedido.parse(req.body));
    return reply.code(201).send({ codigo: pedido.codigo });
  });

  const acharPorCodigo = (codigo: string) => {
    const p = db.select().from(pedidos).where(eq(pedidos.codigo, codigo.toUpperCase())).get();
    if (!p) throw new ErroDeUso('Não achamos esse código. Confira as letras e os números.', 404);
    return { p, lista: db.select().from(itens).where(eq(itens.pedidoId, p.id)).all() };
  };

  app.get<{ Params: { codigo: string } }>('/api/pedidos/:codigo', limite(30), async (req) => {
    const { p, lista } = acharPorCodigo(req.params.codigo);
    const { valores } = lerConfiguracoes(db);
    const pix =
      p.situacao === 'aprovado' && p.totalCentavos
        ? gerarPix(valores, { valorCentavos: p.totalCentavos, txid: p.codigo })
        : null;
    return {
      codigo: p.codigo,
      situacao: p.situacao,
      criadoEm: p.criadoEm,
      prazo: p.prazo,
      totalCentavos: p.totalCentavos,
      itens: lista.map((i) => ({
        alturaMm: i.parametros.alturaMm,
        larguraMm: i.parametros.diametroTopoMm,
        cor: i.cor,
        material: i.material,
        quantidade: i.quantidade,
        precoCentavos: i.precoCentavos,
      })),
      pix: pix
        ? {
            copiaECola: pix,
            recebedor: valores.pixNome,
            qr: await QRCode.toDataURL(pix, { margin: 2, width: 280 }),
          }
        : null,
    };
  });

  app.get<{ Params: { codigo: string; n: string } }>(
    '/api/pedidos/:codigo/itens/:n/imagem.png',
    limite(60),
    async (req, reply) => {
      const item = acharPorCodigo(req.params.codigo).lista[Number(req.params.n)];
      if (!item) throw naoEncontrado('Item');
      return reply
        .type('image/png')
        .header('cache-control', 'private, max-age=300')
        .send(imagemMontada(item.parametros, item.corHex, areaUtil(db)));
    },
  );
}
