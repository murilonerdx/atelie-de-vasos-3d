import { z } from 'zod';

export const RESULTADOS = ['aprovado', 'atencao', 'reprovado'] as const;
export const VERIFICACOES = [
  'solido',
  'parede',
  'balanco',
  'tamanho',
  'furos',
  'estabilidade',
] as const;

export type Verificacao = (typeof VERIFICACOES)[number];

export const esquemaResultado = z.enum(RESULTADOS);
export type Resultado = z.infer<typeof esquemaResultado>;

/** Cada problema traz uma frase para o artesão e, se houver, botões de correção. */
export const esquemaItemConferencia = z.strictObject({
  verificacao: z.enum(VERIFICACOES),
  resultado: esquemaResultado,
  /** Valor medido na peça, em mm, graus ou proporção. `null` quando não é uma medida. */
  medido: z.number().nullable(),
  mensagem: z.string().min(1),
  correcoes: z.array(z.strictObject({ id: z.string().min(1), rotulo: z.string().min(1) })),
});

export type ItemConferencia = z.infer<typeof esquemaItemConferencia>;

/** Exige as seis verificações, uma vez cada: conferência incompleta não libera arquivo. */
export const esquemaConferencia = z
  .array(esquemaItemConferencia)
  .refine(
    (itens) =>
      itens.length === VERIFICACOES.length &&
      new Set(itens.map((i) => i.verificacao)).size === VERIFICACOES.length,
    'A conferência precisa ter as seis verificações, uma vez cada',
  );
export type Conferencia = z.infer<typeof esquemaConferencia>;

/** O pior item decide. Sem itens, reprova: nada foi conferido. */
export function resultadoGeral(itens: readonly { resultado: Resultado }[]): Resultado {
  if (itens.length === 0 || itens.some((i) => i.resultado === 'reprovado')) return 'reprovado';
  return itens.some((i) => i.resultado === 'atencao') ? 'atencao' : 'aprovado';
}
