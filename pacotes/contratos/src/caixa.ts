import { z } from 'zod';

export const TIPOS_DE_CAIXA = {
  abas: 'Caixa de envio, fecha com fita',
  tampa: 'Caixa de presente, base e tampa',
} as const;
export type TipoDeCaixa = keyof typeof TIPOS_DE_CAIXA;

/** Espessuras comuns de papelão, em mm. */
export const PAPELOES = {
  '0.5': 'Papel cartão, 0,5 mm',
  '1.5': 'Papelão fino, 1,5 mm',
  '3': 'Papelão comum, 3 mm',
  '4': 'Papelão grosso, 4 mm',
  '7': 'Papelão duplo, 7 mm',
} as const;

const lado = (nome: string) =>
  z
    .number(`${nome}: informe um número`)
    .min(20, `${nome}: o mínimo é 2 cm`)
    .max(600, `${nome}: o máximo é 60 cm`);

/** O que vai dentro, a proteção em volta e o papelão. A caixa é calculada a partir disso. */
export const esquemaCaixa = z.strictObject({
  tipo: z.enum(Object.keys(TIPOS_DE_CAIXA) as [TipoDeCaixa]).default('abas'),
  larguraMm: lado('Largura'),
  profundidadeMm: lado('Profundidade'),
  alturaMm: lado('Altura'),
  /** Espaço para proteção em cada lado do vaso. */
  folgaMm: z.number().min(0).max(80).default(15),
  papelaoMm: z.number().min(0.3).max(8).default(3),
});
export type PedidoDeCaixa = z.infer<typeof esquemaCaixa>;

export interface TamanhoLido {
  larguraMm: number;
  profundidadeMm: number;
  alturaMm: number;
}

/**
 * Entende um tamanho escrito do jeito que se fala: "12 por 15 cm", "10x10x20",
 * "15 de altura e 12 de largura". Sem unidade, conta em centímetros.
 */
export function lerTamanho(frase: string): TamanhoLido | null {
  const t = frase
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/(\d),(\d)/g, '$1.$2');
  const N = String.raw`(\d+(?:\.\d+)?)\s*(mm|milimetros?|cm|centimetros?)?`;
  const unidadeGeral = /\b\d*\s*(mm|milimetros?)\b/.test(t) ? 'mm' : 'cm';
  const emMm = (n: string | undefined, u: string | undefined) =>
    Number(n) * ((u ?? unidadeGeral).startsWith('m') ? 1 : 10);

  const seguidos = new RegExp(`${N}\\s*(?:x|por|×)\\s*${N}(?:\\s*(?:x|por|×)\\s*${N})?`).exec(t);
  const achar = (palavras: string) => {
    const antes = new RegExp(`\\b(?:${palavras})\\s*(?:de|e|eh|:|=)?\\s*${N}`).exec(t);
    const depois = new RegExp(`${N}\\s*(?:de|na|no)?\\s*(?:${palavras})\\b`).exec(t);
    // "15 de altura e 12 de largura": o número vem antes da palavra.
    const m = depois ?? antes;
    return m ? emMm(m[1], m[2]) : null;
  };
  let altura = achar('altura|alto|comprido');
  let largura = achar('largura|largo|diametro|boca');
  let fundo = achar('profundidade|fundo');
  if (seguidos && (altura === null || largura === null)) {
    const [, a, ua, b, ub, c, uc] = seguidos;
    // Uma unidade escrita só no fim vale para todos: "12 por 15 cm".
    const u = uc ?? ub ?? ua;
    const medidas = [emMm(a, ua ?? u), emMm(b, ub ?? u), c ? emMm(c, uc ?? u) : null];
    largura = medidas[0] ?? null;
    if (medidas[2] !== null) [fundo, altura] = [medidas[1] ?? null, medidas[2] ?? null];
    else altura = medidas[1] ?? null;
  }
  if (altura === null || largura === null) return null;
  return { larguraMm: largura, profundidadeMm: fundo ?? largura, alturaMm: altura };
}
