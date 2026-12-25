import { z } from 'zod';
import { esquemaArte } from './arte.ts';
import {
  esquemaCorpo,
  esquemaEnfeite,
  esquemaForma,
  esquemaFormato,
  esquemaFoto,
  esquemaLogo,
  esquemaNome,
  esquemaSilhueta,
  LIMITE_ENFEITES,
  LIMITE_FOTOS,
} from './enfeites.ts';

/** Aumente ao mudar o formato e escreva a conversão dos desenhos antigos. */
export const VERSAO_ESQUEMA_VASO = 1;

export const TIPOS_TEXTURA = ['lisa', 'ondas', 'canelada', 'facetas'] as const;
export const AMBIENTES = ['interno', 'externo'] as const;

/**
 * Fonte única das faixas: o esquema, os controles da tela e a IA leem daqui.
 * Medidas em milímetros e ângulos em graus.
 */
/** Entortar ou amassar o corpo afina a parede em alguns pontos; esta espessura compensa. */
export const PAREDE_FORMA_LIVRE_MM = 2.8;

export const FAIXAS = {
  alturaMm: { min: 40, max: 240, padrao: 100, inteiro: false, nome: 'Altura' },
  diametroTopoMm: { min: 40, max: 210, padrao: 100, inteiro: false, nome: 'Largura da borda' },
  diametroBaseMm: { min: 35, max: 200, padrao: 70, inteiro: false, nome: 'Largura da base' },
  'forma.forca': { min: 0.3, max: 1.5, padrao: 1, inteiro: false, nome: 'Quanto muda' },
  barrigaMm: { min: -20, max: 30, padrao: 6, inteiro: false, nome: 'Curva do corpo' },
  torcaoGraus: { min: -180, max: 180, padrao: 60, inteiro: false, nome: 'Torção' },
  'textura.quantidade': { min: 3, max: 60, padrao: 16, inteiro: true, nome: 'Repetições' },
  'textura.profundidadeMm': { min: 0, max: 6, padrao: 2.5, inteiro: false, nome: 'Relevo' },
  paredeMm: { min: 1.6, max: 5, padrao: 2, inteiro: false, nome: 'Espessura' },
  fundoMm: { min: 2, max: 8, padrao: 3, inteiro: false, nome: 'Fundo' },
  'furos.quantidade': { min: 0, max: 7, padrao: 1, inteiro: true, nome: 'Furos' },
  'furos.diametroMm': { min: 5, max: 15, padrao: 8, inteiro: false, nome: 'Tamanho do furo' },
} as const;

export type CampoNumerico = keyof typeof FAIXAS;

const numero = (campo: CampoNumerico) => {
  const { min, max, padrao, inteiro, nome } = FAIXAS[campo];
  const base = z
    .number(`${nome}: informe um número`)
    .min(min, `${nome}: o mínimo é ${min}`)
    .max(max, `${nome}: o máximo é ${max}`);
  return (inteiro ? base.int(`${nome}: use um número inteiro`) : base).default(padrao);
};

/** Regras que dependem da peça pronta (tamanho externo, distância entre furos) ficam no núcleo. */
export const esquemaVaso = z.strictObject({
  versaoEsquema: z.literal(VERSAO_ESQUEMA_VASO).default(VERSAO_ESQUEMA_VASO),
  alturaMm: numero('alturaMm'),
  diametroTopoMm: numero('diametroTopoMm'),
  diametroBaseMm: numero('diametroBaseMm'),
  barrigaMm: numero('barrigaMm'),
  torcaoGraus: numero('torcaoGraus'),
  textura: z
    .strictObject({
      tipo: z.enum(TIPOS_TEXTURA).default('ondas'),
      quantidade: numero('textura.quantidade'),
      profundidadeMm: numero('textura.profundidadeMm'),
    })
    .prefault({}),
  paredeMm: numero('paredeMm'),
  fundoMm: numero('fundoMm'),
  furos: z
    .strictObject({
      quantidade: numero('furos.quantidade'),
      diametroMm: numero('furos.diametroMm'),
    })
    .prefault({}),
  pratinho: z.boolean().default(true),
  ambiente: z.enum(AMBIENTES).default('interno'),
  formato: esquemaFormato,
  silhueta: esquemaSilhueta,
  forma: esquemaForma,
  corpo: esquemaCorpo,
  /** Desenho em relevo que cobre a volta toda. */
  arte: esquemaArte.nullable().default(null),
  enfeites: z.array(esquemaEnfeite).max(LIMITE_ENFEITES).default([]),
  nome: esquemaNome.prefault({}),
  logo: esquemaLogo.nullable().default(null),
  fotos: z.array(esquemaFoto).max(LIMITE_FOTOS).default([]),
});

export type Vaso = z.infer<typeof esquemaVaso>;

/** Figura de corpo inteiro não usa pratinho: a água sai por baixo do corpo. */
export const temPratinho = (vaso: Pick<Vaso, 'pratinho' | 'corpo'>) =>
  vaso.pratinho && vaso.corpo === 'nenhum';

/** Sem furo, a peça é um cachepô: a planta fica em outro vaso, com furo, dentro dele. */
export const ehCachepo = (vaso: Pick<Vaso, 'furos'>) => vaso.furos.quantidade === 0;

/** Traz números fora da faixa para o limite mais próximo. Usado com respostas da IA. */
export function limitarVaso(bruto: Record<string, unknown>): Vaso {
  const copia = structuredClone(bruto) as Record<string, unknown>;
  for (const [campo, { min, max, inteiro }] of Object.entries(FAIXAS)) {
    const [a = '', b] = campo.split('.');
    const alvo = (b ? copia[a] : copia) as Record<string, unknown> | undefined;
    const chave = b ?? a;
    const v = alvo?.[chave];
    if (!alvo || typeof v !== 'number' || !Number.isFinite(v)) continue;
    const x = Math.min(max, Math.max(min, v));
    alvo[chave] = inteiro ? Math.round(x) : Math.round(x * 10) / 10;
  }
  return esquemaVaso.parse(copia);
}
