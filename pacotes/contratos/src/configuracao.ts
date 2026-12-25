import { z } from 'zod';

export const LIMITE_CORES = 48;
export const esquemaCor = z.strictObject({
  nome: z.string().trim().min(1, 'Dê um nome para cada cor').max(30),
  hex: z.string().regex(/^#[0-9a-f]{6}$/i, 'Escolha uma cor'),
  /** Segunda cor, nos fios de duas cores: o vaso muda de tom de baixo para cima. */
  hex2: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i, 'Escolha uma cor')
    .optional(),
  acabamento: z.enum(['fosco', 'brilhante', 'metalico', 'marmore']).optional(),
});
export type CorDisponivel = z.infer<typeof esquemaCor>;

const texto = (max: number) => z.string().trim().max(max);
const centavos = z.number().int().min(0).max(100_000_00);

/** WhatsApp só com números, com o 55 na frente. Vazio = ainda não informado. */
export const normalizarWhatsapp = (v: string) => {
  const n = v.replace(/\D/g, '').replace(/^0+/, '');
  return n.length === 10 || n.length === 11 ? `55${n}` : n;
};
const formatoWhatsapp = /^55\d{10,11}$/;
export const esquemaWhatsapp = z
  .string()
  .transform(normalizarWhatsapp)
  .refine((v) => formatoWhatsapp.test(v), 'Escreva o WhatsApp com DDD. Exemplo: (11) 98765-4321');

/**
 * Cada configuração tem um formato, um valor inicial e a marca `exemplo`.
 * Valores de exemplo são fictícios: a tela pede para o dono conferir.
 */
export const CONFIGURACOES = {
  nomeAtelie: { esquema: texto(60).min(1), inicial: 'Ateliê de Vasos', exemplo: false },
  whatsapp: { esquema: z.literal('').or(esquemaWhatsapp), inicial: '', exemplo: false },
  pixChave: { esquema: texto(77), inicial: '', exemplo: false },
  pixNome: { esquema: texto(60), inicial: '', exemplo: false },
  pixCidade: { esquema: texto(40), inicial: '', exemplo: false },
  fornecedorCentavosPorGrama: { esquema: centavos, inicial: 18, exemplo: true },
  fornecedorMinimoCentavos: { esquema: centavos, inicial: 0, exemplo: true },
  freteCentavos: { esquema: centavos, inicial: 600, exemplo: true },
  embalagemCentavos: { esquema: centavos, inicial: 300, exemplo: true },
  acabamentoMinutos: { esquema: z.number().min(0).max(10_000), inicial: 15, exemplo: true },
  valorHoraCentavos: { esquema: centavos, inicial: 2400, exemplo: true },
  plantaCentavos: { esquema: centavos, inicial: 0, exemplo: true },
  reservaPct: { esquema: z.number().min(0).max(200), inicial: 5, exemplo: true },
  margemPct: { esquema: z.number().min(0).max(99), inicial: 40, exemplo: true },
  taxasPct: { esquema: z.number().min(0).max(99), inicial: 5, exemplo: true },
  cores: {
    esquema: z.array(esquemaCor).min(1, 'Deixe pelo menos uma cor').max(LIMITE_CORES),
    inicial: [
      { nome: 'Terracota', hex: '#b9623f' },
      { nome: 'Areia', hex: '#d8c3a0' },
      { nome: 'Verde-musgo', hex: '#6f8262' },
      { nome: 'Branco', hex: '#eeece6' },
      { nome: 'Grafite', hex: '#4b4f52' },
      { nome: 'Preto', hex: '#1f2022' },
      { nome: 'Madeira', hex: '#a37b52' },
      { nome: 'Barro escuro', hex: '#7a4230' },
      { nome: 'Mostarda', hex: '#d49a1f' },
      { nome: 'Laranja queimado', hex: '#d2601a' },
      { nome: 'Coral', hex: '#f0765f' },
      { nome: 'Vinho', hex: '#6d1f35' },
      { nome: 'Rosa-chá', hex: '#e3a9a3' },
      { nome: 'Rosa-chiclete', hex: '#ec6fa5' },
      { nome: 'Lilás', hex: '#c3a6dc' },
      { nome: 'Lavanda', hex: '#9486c9' },
      { nome: 'Roxo profundo', hex: '#472a63' },
      { nome: 'Roxo elétrico', hex: '#7b35e0' },
      { nome: 'Índigo', hex: '#2f3c7e' },
      { nome: 'Azul-bebê', hex: '#a9cbe6' },
      { nome: 'Azul-petróleo', hex: '#145a66' },
      { nome: 'Turquesa', hex: '#22a9a4' },
      { nome: 'Verde-água', hex: '#9fd6c3' },
      { nome: 'Verde-floresta', hex: '#28553b' },
      { nome: 'Verde-chá', hex: '#b4c08a' },
      { nome: 'Verde-abacate', hex: '#8a9a2f' },
      { nome: 'Verde-neon', hex: '#86e02c' },
      { nome: 'Amarelo-manteiga', hex: '#f3dc8c' },
      { nome: 'Dourado', hex: '#c99a3c', acabamento: 'metalico' },
      { nome: 'Prata', hex: '#b9bec4', acabamento: 'metalico' },
      { nome: 'Cobre', hex: '#b8683f', acabamento: 'metalico' },
      { nome: 'Madrepérola', hex: '#f1e4e6', hex2: '#b9d5dc', acabamento: 'brilhante' },
      { nome: 'Pôr do sol', hex: '#d8385e', hex2: '#f7b538', acabamento: 'brilhante' },
      { nome: 'Galáxia', hex: '#1d1a4b', hex2: '#b14fc5', acabamento: 'brilhante' },
      { nome: 'Aurora', hex: '#1f9e8f', hex2: '#8d5be8', acabamento: 'brilhante' },
      { nome: 'Abismo', hex: '#0b2545', hex2: '#2bb3b1', acabamento: 'brilhante' },
      { nome: 'Lava', hex: '#3b0d11', hex2: '#ff5a1f', acabamento: 'brilhante' },
      { nome: 'Algodão-doce', hex: '#f6a6c9', hex2: '#a5d3f5', acabamento: 'brilhante' },
      { nome: 'Musgo e ouro', hex: '#2f4f34', hex2: '#d1a83f', acabamento: 'brilhante' },
      { nome: 'Ametista', hex: '#4a2a7b', hex2: '#d9b8f3', acabamento: 'brilhante' },
      { nome: 'Mármore branco', hex: '#efefec', acabamento: 'marmore' },
      { nome: 'Mármore negro', hex: '#2c2d30', acabamento: 'marmore' },
    ],
    exemplo: true,
  },
} satisfies Record<string, { esquema: z.ZodType; inicial: unknown; exemplo: boolean }>;

export type ChaveConfiguracao = keyof typeof CONFIGURACOES;
export type Configuracoes = {
  [K in ChaveConfiguracao]: z.infer<(typeof CONFIGURACOES)[K]['esquema']>;
};
/** O cliente só vê preço depois que o dono conferir todos estes. */
export const CHAVES_DE_PRECO = [
  'fornecedorCentavosPorGrama',
  'fornecedorMinimoCentavos',
  'freteCentavos',
  'embalagemCentavos',
  'acabamentoMinutos',
  'valorHoraCentavos',
  'plantaCentavos',
  'reservaPct',
  'margemPct',
  'taxasPct',
] as const satisfies readonly ChaveConfiguracao[];

export const esquemaMudancaConfiguracoes = z
  .strictObject(
    Object.fromEntries(
      Object.entries(CONFIGURACOES).map(([k, c]) => [k, (c.esquema as z.ZodType).optional()]),
    ),
  )
  .transform((v) => v as Partial<Configuracoes>);
