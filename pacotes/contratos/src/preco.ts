import { z } from 'zod';

const centavos = z.number().int().min(0).max(100_000_00);
const porcento = z.number().min(0).max(99);

/** Tudo por unidade. Dinheiro em centavos inteiros. */
export const esquemaCustos = z
  .strictObject({
    fornecedorCentavos: centavos,
    freteCentavos: centavos,
    embalagemCentavos: centavos,
    acabamentoMinutos: z.number().min(0).max(10_000),
    valorHoraCentavos: centavos,
    plantaCentavos: centavos,
    reservaPct: z.number().min(0).max(200),
    margemPct: porcento,
    taxasPct: porcento,
  })
  .refine((c) => c.margemPct + c.taxasPct < 100, {
    message: 'Margem e taxas somadas precisam ficar abaixo de 100%',
    path: ['margemPct'],
  });
export type Custos = z.infer<typeof esquemaCustos>;

export interface Preco {
  custoDiretoCentavos: number;
  comReservaCentavos: number;
  /** Antes do arredondamento. */
  calculadoCentavos: number;
  precoCentavos: number;
}

/** Sobe até o próximo valor terminado em ,90. */
export const arredondarPara90 = (c: number) => Math.ceil((c - 90) / 100) * 100 + 90;

export function calcularPreco(custos: Custos): Preco {
  const c = esquemaCustos.parse(custos);
  const custoDiretoCentavos =
    c.fornecedorCentavos +
    c.freteCentavos +
    c.embalagemCentavos +
    c.plantaCentavos +
    Math.round((c.acabamentoMinutos * c.valorHoraCentavos) / 60);
  const comReservaCentavos = Math.round((custoDiretoCentavos * (100 + c.reservaPct)) / 100);
  const calculadoCentavos = Math.round(
    (comReservaCentavos * 100) / (100 - c.margemPct - c.taxasPct),
  );
  return {
    custoDiretoCentavos,
    comReservaCentavos,
    calculadoCentavos,
    precoCentavos: calculadoCentavos > 0 ? arredondarPara90(calculadoCentavos) : 0,
  };
}

export const emReais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * Número escrito à brasileira. Um ponto seguido de 1 ou 2 algarismos é decimal ("24.50");
 * seguido de 3, é milhar ("1.250"). Devolve `null` se não for um número.
 */
export function lerNumero(texto: string): number | null {
  let t = texto.trim();
  if (!/^\d[\d.]*(,\d*)?$/.test(t)) return null;
  t = t.includes(',') || !/^\d+\.\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Gramas por cm³. */
export const DENSIDADE = { PLA: 1.24, PETG: 1.27, ASA: 1.07 } as const;
export const pesoGramas = (volumeMm3: number, material: keyof typeof DENSIDADE) =>
  (volumeMm3 / 1000) * DENSIDADE[material];
