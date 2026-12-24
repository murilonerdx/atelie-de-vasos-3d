import { z } from 'zod';

export const MATERIAIS = ['PLA', 'PETG', 'ASA'] as const;
export const esquemaMaterial = z.enum(MATERIAIS);
export type Material = z.infer<typeof esquemaMaterial>;

export const esquemaAreaUtil = z.strictObject({
  larguraMm: z.number().positive(),
  profundidadeMm: z.number().positive(),
  alturaMm: z.number().positive(),
});
export type AreaUtil = z.infer<typeof esquemaAreaUtil>;

/** Padrão até o fornecedor informar a impressora dele. */
export const AREA_UTIL_PADRAO: AreaUtil = { larguraMm: 220, profundidadeMm: 220, alturaMm: 250 };
