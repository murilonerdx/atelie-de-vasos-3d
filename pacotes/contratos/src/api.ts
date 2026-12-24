import { z } from 'zod';
import { esquemaWhatsapp } from './configuracao.ts';
import { esquemaAreaUtil, esquemaMaterial } from './fornecedor.ts';
import { esquemaSituacao } from './pedido.ts';
import { esquemaCustos } from './preco.ts';
import { esquemaVaso } from './vaso.ts';

export const esquemaItemPedido = z.strictObject({
  vaso: esquemaVaso,
  cor: z.string().trim().min(1, 'Escolha uma cor').max(30),
  material: esquemaMaterial,
  quantidade: z.number('Informe a quantidade').int().min(1, 'Peça pelo menos 1').max(50),
});
export type ItemPedido = z.infer<typeof esquemaItemPedido>;

export const esquemaNovoPedido = z.strictObject({
  nome: z.string().trim().min(2, 'Escreva seu nome').max(80),
  whatsapp: esquemaWhatsapp,
  /** Só quando houver entrega. */
  endereco: z.string().trim().max(300).default(''),
  observacoes: z.string().trim().max(500).default(''),
  itens: z.array(esquemaItemPedido).min(1).max(5),
});
export type NovoPedido = z.input<typeof esquemaNovoPedido>;

export const esquemaAprovacao = z.strictObject({
  prazo: z.iso.date('Escolha o prazo'),
  itens: z
    .array(
      z.strictObject({
        id: z.string(),
        custos: esquemaCustos,
        /** Preço por unidade definido pelo artesão. Sem ele, vale o calculado. */
        precoCentavos: z.number().int().min(1).max(100_000_00).nullable().default(null),
      }),
    )
    .min(1),
});

export const esquemaMudancaSituacao = z.strictObject({
  para: esquemaSituacao,
  nota: z.string().trim().max(500).default(''),
});

export const esquemaVasoSalvo = z.strictObject({
  nome: z.string().trim().min(1, 'Dê um nome ao vaso').max(60),
  parametros: esquemaVaso,
  cor: z.string().trim().max(30).default(''),
  publicado: z.boolean().default(false),
});

export const esquemaFornecedor = z.strictObject({
  nome: z.string().trim().min(1, 'Escreva o nome').max(80),
  whatsapp: z.literal('').or(esquemaWhatsapp),
  areaUtil: esquemaAreaUtil,
  materiais: z.array(esquemaMaterial).min(1, 'Marque pelo menos um material'),
  bicoMm: z.number().min(0.1).max(2),
  padrao: z.boolean().default(false),
});

export const esquemaPedidoIA = z.strictObject({
  texto: z.string().trim().min(2, 'Descreva o vaso').max(400),
});
export const esquemaAjusteIA = esquemaPedidoIA.extend({ vaso: esquemaVaso });

export interface OpcaoVaso {
  descricao: string;
  vaso: z.infer<typeof esquemaVaso>;
}
export interface RespostaIA {
  opcoes: OpcaoVaso[];
  observacao: string;
  origem: 'modelo' | 'palavras';
}
