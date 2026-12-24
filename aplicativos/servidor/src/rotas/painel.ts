import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  calcularPreco,
  esquemaAprovacao,
  esquemaCustos,
  esquemaFornecedor,
  esquemaItemPedido,
  esquemaMaterial,
  esquemaMudancaConfiguracoes,
  esquemaMudancaSituacao,
  esquemaVaso,
  esquemaVasoSalvo,
  type Vaso,
  VERSAO_ESQUEMA_VASO,
} from '@atelie/contratos';
import { and, asc, desc, eq, inArray, max, ne } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { backupAtrasado } from '../backup.ts';
import {
  clientes,
  eventos,
  fornecedores,
  itens,
  pacotes,
  pedidos,
  vasos,
} from '../banco/esquema.ts';
import type { Banco } from '../banco/index.ts';
import { ErroDeUso, naoEncontrado } from '../erros.ts';
import { gerarPacote } from '../pacote/index.ts';
import {
  areaUtil,
  custosSugeridos,
  fornecedorPadrao,
  lerConfiguracoes,
  salvarConfiguracoes,
} from '../servicos/configuracoes.ts';
import { hashVaso, imagemMontada, pesoTotal, resumir } from '../servicos/geometria.ts';
import {
  apagarCliente,
  aprovarPedido,
  buscarPedido,
  gerarCodigo,
  mesmaPessoa,
  mudarSituacao,
} from '../servicos/pedidos.ts';

type ComId = { Params: { id: string } };

/** Todas estas rotas passam antes pela conferência de login, em app.ts. */
export function rotasPainel(
  app: FastifyInstance,
  db: Banco,
  pastaDados: string,
  pastaBackups?: string,
) {
  const pastaPacotes = join(pastaDados, 'pacotes');
  const atelie = () => {
    const { nomeAtelie, whatsapp } = lerConfiguracoes(db).valores;
    return { nome: nomeAtelie, whatsapp };
  };

  const bico = () => fornecedorPadrao(db)?.bicoMm ?? 0.4;

  // --- Hoje
  app.get('/tarefas', async () => {
    const abertos = db
      .select({ situacao: pedidos.situacao })
      .from(pedidos)
      .where(and(ne(pedidos.situacao, 'entregue'), ne(pedidos.situacao, 'cancelado')))
      .all();
    const contar = (...s: string[]) => abertos.filter((p) => s.includes(p.situacao)).length;
    const { aConferir, valores } = lerConfiguracoes(db);
    return {
      aprovar: contar('novo', 'em_analise'),
      receber: contar('aprovado'),
      enviar: contar('pago'),
      noFornecedor: contar('enviado_ao_fornecedor'),
      acabar: contar('impresso', 'acabamento'),
      entregar: contar('pronto'),
      configurar: {
        valoresAConferir: aConferir.length,
        semWhatsapp: !valores.whatsapp,
        semPix: !valores.pixChave,
        semFornecedor: !fornecedorPadrao(db),
      },
      backupAtrasado: pastaBackups !== undefined && backupAtrasado(pastaBackups),
    };
  });

  // --- Pedidos
  app.get('/pedidos', async () => {
    const lista = db
      .select({ pedido: pedidos, cliente: clientes.nome })
      .from(pedidos)
      .leftJoin(clientes, eq(clientes.id, pedidos.clienteId))
      .orderBy(desc(pedidos.criadoEm))
      .all();
    return lista.map(({ pedido, cliente }) => ({
      id: pedido.id,
      codigo: pedido.codigo,
      situacao: pedido.situacao,
      totalCentavos: pedido.totalCentavos,
      prazo: pedido.prazo,
      criadoEm: pedido.criadoEm,
      cliente: cliente ?? 'Cliente apagado',
    }));
  });

  app.get<ComId>('/pedidos/:id', async (req) => {
    const pedido = buscarPedido(db, req.params.id);
    const area = areaUtil(db);
    const { valores, aConferir, precoConferido } = lerConfiguracoes(db);
    return {
      ...pedido,
      cliente: pedido.clienteId
        ? db.select().from(clientes).where(eq(clientes.id, pedido.clienteId)).get()
        : null,
      /** Códigos de todos os pedidos da mesma pessoa, para o aviso de apagar dados. */
      pedidosDaPessoa: pedido.clienteId
        ? db
            .select({ codigo: pedidos.codigo })
            .from(pedidos)
            .where(inArray(pedidos.clienteId, mesmaPessoa(db, pedido.clienteId)))
            .all()
            .map((x) => x.codigo)
        : [],
      itens: db
        .select()
        .from(itens)
        .where(eq(itens.pedidoId, pedido.id))
        .all()
        .map((i) => {
          const r = resumir(i.parametros, area);
          const gramas = r.medidas ? pesoTotal(r.medidas, i.material) : 0;
          const custos = i.custos ?? custosSugeridos(valores, gramas);
          return {
            ...i,
            custos,
            gramas,
            resultado: r.resultado,
            conferencia: r.conferencia,
            precoSugerido: calcularPreco(custos),
          };
        }),
      eventos: db
        .select()
        .from(eventos)
        .where(eq(eventos.pedidoId, pedido.id))
        .orderBy(asc(eventos.quando))
        .all(),
      pacotes: db
        .select()
        .from(pacotes)
        .where(eq(pacotes.pedidoId, pedido.id))
        .orderBy(desc(pacotes.versao))
        .all(),
      fornecedor: fornecedorPadrao(db) ?? null,
      precoConferido,
      aConferir,
    };
  });

  app.get<ComId>('/itens/:id/imagem.png', async (req, reply) => {
    const i = db.select().from(itens).where(eq(itens.id, req.params.id)).get();
    if (!i) throw naoEncontrado('Item');
    return reply.type('image/png').send(imagemMontada(i.parametros, i.corHex, areaUtil(db)));
  });

  app.post<ComId>('/pedidos/:id/aprovar', async (req) => {
    aprovarPedido(db, req.params.id, esquemaAprovacao.parse(req.body));
    return { ok: true };
  });

  app.post<ComId>('/pedidos/:id/situacao', async (req) => {
    const { para, nota } = esquemaMudancaSituacao.parse(req.body);
    db.transaction((tx) => mudarSituacao(tx, req.params.id, para, nota));
    return { ok: true };
  });

  /** Um pacote por vez: duas abas não podem disputar o mesmo número de versão. */
  let filaPacotes: Promise<unknown> = Promise.resolve();
  const podeGerar = (id: string) => {
    const pedido = buscarPedido(db, id);
    if (['novo', 'em_analise', 'cancelado'].includes(pedido.situacao))
      throw new ErroDeUso('Aprove o pedido antes de gerar os arquivos.', 409);
    return pedido;
  };
  const novoPacote = async (id: string) => {
    const pedido = podeGerar(id);
    const lista = db.select().from(itens).where(eq(itens.pedidoId, pedido.id)).all();
    const anterior = db
      .select({ v: max(pacotes.versao) })
      .from(pacotes)
      .where(eq(pacotes.pedidoId, pedido.id))
      .get();
    const versao = (anterior?.v ?? 0) + 1;
    const p = await gerarPacote(
      {
        codigo: pedido.codigo,
        versao,
        data: new Date(),
        atelie: atelie(),
        bicoMm: bico(),
        itens: lista.map((i) => ({ ...i, vaso: i.parametros })),
      },
      areaUtil(db),
    );
    podeGerar(id); // pode ter sido cancelado enquanto os arquivos eram feitos
    mkdirSync(pastaPacotes, { recursive: true });
    writeFileSync(join(pastaPacotes, p.nome), p.zip);
    return db
      .insert(pacotes)
      .values({
        pedidoId: pedido.id,
        versao,
        arquivo: p.nome,
        sha256: p.sha256,
        mensagem: p.mensagem,
      })
      .returning()
      .get();
  };
  app.post<ComId>('/pedidos/:id/pacote', async (req) => {
    const este = filaPacotes.then(() => novoPacote(req.params.id));
    filaPacotes = este.catch(() => {});
    return este;
  });

  app.get<ComId>('/pacotes/:id/arquivo', async (req, reply) => {
    const p = db.select().from(pacotes).where(eq(pacotes.id, req.params.id)).get();
    if (!p) throw naoEncontrado('Pacote');
    return reply
      .type('application/zip')
      .header('content-disposition', `attachment; filename="${p.arquivo}"`)
      .send(readFileSync(join(pastaPacotes, p.arquivo)));
  });

  /** Pacote direto do editor, para pedir orçamento ou imprimir uma peça de teste. */
  app.post('/pacote-avulso', async (req, reply) => {
    const item = esquemaItemPedido.parse(req.body);
    const { cores } = lerConfiguracoes(db).valores;
    const corHex = cores.find((c) => c.nome === item.cor)?.hex ?? '#b9623f';
    const p = await gerarPacote(
      {
        codigo: gerarCodigo().replace('PED', 'TESTE'),
        versao: 1,
        data: new Date(),
        atelie: atelie(),
        bicoMm: bico(),
        itens: [{ ...item, corHex }],
      },
      areaUtil(db),
    );
    return reply
      .type('application/zip')
      .header('content-disposition', `attachment; filename="${p.nome}"`)
      .send(p.zip);
  });

  // --- Preço com os custos abertos, só para o artesão
  const esquemaEstimativa = z.strictObject({ vaso: esquemaVaso, material: esquemaMaterial });
  app.post('/preco', async (req) => {
    const { vaso, material } = esquemaEstimativa.parse(req.body);
    const { medidas } = resumir(vaso, areaUtil(db));
    if (!medidas) throw new ErroDeUso('Corrija o desenho para ver o preço.', 409);
    const { valores, precoConferido } = lerConfiguracoes(db);
    const gramas = pesoTotal(medidas, material);
    const custos = custosSugeridos(valores, gramas);
    return { gramas, custos, ...calcularPreco(custos), precoConferido };
  });
  app.post('/calcular', async (req) => calcularPreco(esquemaCustos.parse(req.body)));

  // --- Vasos salvos
  app.get('/vasos', async () =>
    db
      .select()
      .from(vasos)
      .orderBy(desc(vasos.criadoEm))
      .all()
      .map((v) => ({ ...v, resultado: resumir(v.parametros, areaUtil(db)).resultado })),
  );

  const linhaVaso = (body: unknown) => {
    const v = esquemaVasoSalvo.parse(body);
    if (v.publicado && resumir(v.parametros, areaUtil(db)).resultado === 'reprovado')
      throw new ErroDeUso(
        'Este vaso foi reprovado na conferência e não pode ir para a vitrine.',
        409,
      );
    return {
      ...v,
      versaoEsquema: VERSAO_ESQUEMA_VASO,
      hashGeometria: hashVaso(v.parametros as Vaso),
    };
  };
  app.post('/vasos', async (req, reply) =>
    reply.code(201).send(db.insert(vasos).values(linhaVaso(req.body)).returning().get()),
  );
  app.put<ComId>('/vasos/:id', async (req) => {
    const v = db
      .update(vasos)
      .set(linhaVaso(req.body))
      .where(eq(vasos.id, req.params.id))
      .returning()
      .get();
    if (!v) throw naoEncontrado('Vaso');
    return v;
  });
  app.delete<ComId>('/vasos/:id', async (req) => {
    db.delete(vasos).where(eq(vasos.id, req.params.id)).run();
    return { ok: true };
  });
  app.get<ComId>('/vasos/:id/imagem.png', async (req, reply) => {
    const v = db.select().from(vasos).where(eq(vasos.id, req.params.id)).get();
    if (!v) throw naoEncontrado('Vaso');
    const { cores } = lerConfiguracoes(db).valores;
    const hex = (cores.find((c) => c.nome === v.cor) ?? cores[0])?.hex ?? '#b9623f';
    return reply.type('image/png').send(imagemMontada(v.parametros, hex, areaUtil(db)));
  });

  // --- Configurações
  app.get('/configuracoes', async () => lerConfiguracoes(db));
  app.put('/configuracoes', async (req) => {
    const mudancas = esquemaMudancaConfiguracoes.parse(req.body);
    db.transaction((tx) => salvarConfiguracoes(tx, mudancas));
    return lerConfiguracoes(db);
  });

  // --- Fornecedores. Sempre existe exatamente um padrão, se houver algum cadastrado.
  app.get('/fornecedores', async () => db.select().from(fornecedores).all());
  const gravarFornecedor = (body: unknown, id?: string) => {
    const f = esquemaFornecedor.parse(body);
    return db.transaction((tx) => {
      const outros = tx
        .select()
        .from(fornecedores)
        .where(id ? ne(fornecedores.id, id) : undefined)
        .all();
      const padrao = f.padrao || !outros.some((o) => o.padrao);
      if (padrao) tx.update(fornecedores).set({ padrao: false }).run();
      const dados = { ...f, padrao };
      const salvo = id
        ? tx.update(fornecedores).set(dados).where(eq(fornecedores.id, id)).returning().get()
        : tx.insert(fornecedores).values(dados).returning().get();
      if (!salvo) throw naoEncontrado('Fornecedor');
      return salvo;
    });
  };
  app.post('/fornecedores', async (req, reply) => reply.code(201).send(gravarFornecedor(req.body)));
  app.put<ComId>('/fornecedores/:id', async (req) => gravarFornecedor(req.body, req.params.id));
  app.delete<ComId>('/fornecedores/:id', async (req) => {
    db.transaction((tx) => {
      tx.delete(fornecedores).where(eq(fornecedores.id, req.params.id)).run();
      const resto = tx.select().from(fornecedores).all();
      if (resto[0] && !resto.some((r) => r.padrao))
        tx.update(fornecedores).set({ padrao: true }).where(eq(fornecedores.id, resto[0].id)).run();
    });
    return { ok: true };
  });

  // --- Dados do cliente (LGPD)
  app.get<ComId>('/clientes/:id/exportar', async (req, reply) => {
    const ids = mesmaPessoa(db, req.params.id);
    const lista = db.select().from(pedidos).where(inArray(pedidos.clienteId, ids)).all();
    const dados = {
      cadastros: db.select().from(clientes).where(inArray(clientes.id, ids)).all(),
      pedidos: lista.map((p) => ({
        ...p,
        itens: db
          .select()
          .from(itens)
          .where(eq(itens.pedidoId, p.id))
          .all()
          .map(({ custos: _, ...i }) => i),
      })),
    };
    return reply
      .type('application/json')
      .header('content-disposition', 'attachment; filename="dados-do-cliente.json"')
      .send(JSON.stringify(dados, null, 2));
  });
  app.delete<ComId>('/clientes/:id', async (req) => {
    apagarCliente(db, req.params.id);
    return { ok: true };
  });
}
