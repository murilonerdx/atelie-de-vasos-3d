import { randomInt } from 'node:crypto';
import {
  calcularPreco,
  conferirMudanca,
  type esquemaAprovacao,
  type esquemaNovoPedido,
  type Situacao,
} from '@atelie/contratos';
import { and, eq, inArray, ne } from 'drizzle-orm';
import type { z } from 'zod';
import { clientes, eventos, itens, pacotes, pedidos } from '../banco/esquema.ts';
import type { Banco, Conexao } from '../banco/index.ts';
import { ErroDeUso, naoEncontrado } from '../erros.ts';
import { areaUtil, lerConfiguracoes, materiaisDisponiveis } from './configuracoes.ts';
import { hashVaso, resumir } from './geometria.ts';

// Sem 0, O, 1, I e L, que se confundem ao ditar.
const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const gerarCodigo = () =>
  `PED-${Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join('')}`;

export const buscarPedido = (db: Conexao, id: string) => {
  const p = db.select().from(pedidos).where(eq(pedidos.id, id)).get();
  if (!p) throw naoEncontrado('Pedido');
  return p;
};

export function criarPedido(db: Banco, dados: z.output<typeof esquemaNovoPedido>) {
  const area = areaUtil(db);
  const { valores } = lerConfiguracoes(db);
  const materiais = materiaisDisponiveis(db);
  const linhas = dados.itens.map((i) => {
    const cor = valores.cores.find((c) => c.nome === i.cor);
    if (!cor) throw new ErroDeUso('Essa cor não está mais disponível. Escolha outra.');
    if (!materiais.includes(i.material))
      throw new ErroDeUso('Esse material não está mais disponível. Escolha outro.');
    if (resumir(i.vaso, area).resultado === 'reprovado')
      throw new ErroDeUso(
        'Este vaso ainda não pode ser impresso. Ajuste o desenho e tente de novo.',
      );
    return {
      parametros: i.vaso,
      hashGeometria: hashVaso(i.vaso),
      cor: cor.nome,
      corHex: cor.hex,
      material: i.material,
      quantidade: i.quantidade,
    };
  });
  return db.transaction((tx) => {
    const cliente = tx
      .insert(clientes)
      .values({ nome: dados.nome, whatsapp: dados.whatsapp })
      .returning()
      .get();
    let codigo = gerarCodigo();
    while (tx.select().from(pedidos).where(eq(pedidos.codigo, codigo)).get())
      codigo = gerarCodigo();
    const pedido = tx
      .insert(pedidos)
      .values({
        codigo,
        clienteId: cliente.id,
        observacoes: dados.observacoes,
        endereco: dados.endereco,
      })
      .returning()
      .get();
    for (const l of linhas)
      tx.insert(itens)
        .values({ ...l, pedidoId: pedido.id })
        .run();
    tx.insert(eventos).values({ pedidoId: pedido.id, de: null, para: 'novo' }).run();
    return pedido;
  });
}

/** Muda a situação e grava o evento na mesma transação. */
export function mudarSituacao(tx: Conexao, id: string, para: Situacao, nota = '') {
  const { situacao: de, totalCentavos } = buscarPedido(tx, id);
  const m = conferirMudanca(de, para, nota);
  if (!m.permitida) throw new ErroDeUso(m.motivo, 409);
  if (para === 'aprovado' && totalCentavos === null)
    throw new ErroDeUso('Defina preço e prazo para aprovar.', 409);
  if (
    para === 'enviado_ao_fornecedor' &&
    !tx.select().from(pacotes).where(eq(pacotes.pedidoId, id)).get()
  )
    throw new ErroDeUso('Gere o pacote do fornecedor antes de marcar como enviado.', 409);
  tx.update(pedidos).set({ situacao: para }).where(eq(pedidos.id, id)).run();
  tx.insert(eventos).values({ pedidoId: id, de, para, nota }).run();
}

/** Congela custos e preços. O preço é recalculado aqui: a tela só manda os custos. */
export function aprovarPedido(db: Banco, id: string, dados: z.output<typeof esquemaAprovacao>) {
  const area = areaUtil(db);
  db.transaction((tx) => {
    const pedido = buscarPedido(tx, id);
    if (pedido.situacao !== 'novo' && pedido.situacao !== 'em_analise')
      throw new ErroDeUso('Este pedido já foi aprovado ou encerrado.', 409);
    const doPedido = tx.select().from(itens).where(eq(itens.pedidoId, id)).all();
    let total = 0;
    for (const item of doPedido) {
      const a = dados.itens.find((x) => x.id === item.id);
      if (!a) throw new ErroDeUso('Falta o preço de um dos itens.');
      if (resumir(item.parametros, area).resultado === 'reprovado')
        throw new ErroDeUso('Este vaso foi reprovado na conferência e não pode ser aprovado.', 409);
      const preco = a.precoCentavos ?? calcularPreco(a.custos).precoCentavos;
      if (preco <= 0) throw new ErroDeUso('O preço precisa ser maior que zero.');
      total += preco * item.quantidade;
      tx.update(itens)
        .set({ custos: a.custos, precoCentavos: preco })
        .where(eq(itens.id, item.id))
        .run();
    }
    tx.update(pedidos)
      .set({ totalCentavos: total, prazo: dados.prazo })
      .where(eq(pedidos.id, id))
      .run();
    if (pedido.situacao === 'novo') mudarSituacao(tx, id, 'em_analise');
    mudarSituacao(tx, id, 'aprovado');
  });
}

/** Cada pedido guarda seu cadastro; o WhatsApp é o que liga os pedidos de uma pessoa. */
export function mesmaPessoa(db: Conexao, id: string) {
  const c = db.select().from(clientes).where(eq(clientes.id, id)).get();
  if (!c) throw naoEncontrado('Cliente');
  return db
    .select({ id: clientes.id })
    .from(clientes)
    .where(eq(clientes.whatsapp, c.whatsapp))
    .all()
    .map((x) => x.id);
}

/** LGPD: apaga nome, WhatsApp, endereço e textos livres. O histórico de vendas fica sem dono. */
export function apagarCliente(db: Banco, id: string) {
  db.transaction((tx) => {
    const ids = mesmaPessoa(tx, id);
    const abertos = tx
      .select()
      .from(pedidos)
      .where(
        and(
          inArray(pedidos.clienteId, ids),
          ne(pedidos.situacao, 'entregue'),
          ne(pedidos.situacao, 'cancelado'),
        ),
      )
      .all();
    if (abertos.length > 0)
      throw new ErroDeUso('Entregue ou cancele os pedidos abertos deste cliente antes.', 409);
    for (const p of tx.select().from(pedidos).where(inArray(pedidos.clienteId, ids)).all())
      tx.update(eventos).set({ nota: '' }).where(eq(eventos.pedidoId, p.id)).run();
    tx.update(pedidos)
      .set({ observacoes: '', endereco: '' })
      .where(inArray(pedidos.clienteId, ids))
      .run();
    tx.delete(clientes).where(inArray(clientes.id, ids)).run();
  });
}
