import { z } from 'zod';

export const esquemaCor = z.strictObject({
  nome: z.string().trim().min(1, 'Dê um nome para cada cor').max(30),
  hex: z.string().regex(/^#[0-9a-f]{6}$/i, 'Escolha uma cor'),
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
    esquema: z.array(esquemaCor).min(1, 'Deixe pelo menos uma cor').max(24),
    inicial: [
      { nome: 'Terracota', hex: '#b9623f' },
      { nome: 'Areia', hex: '#d8c3a0' },
      { nome: 'Verde-musgo', hex: '#6f8262' },
      { nome: 'Branco', hex: '#eeece6' },
      { nome: 'Grafite', hex: '#4b4f52' },
    ],
    exemplo: true,
  },
} as const satisfies Record<string, { esquema: z.ZodType; inicial: unknown; exemplo: boolean }>;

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
