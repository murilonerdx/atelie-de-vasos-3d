// Modelos prontos: ponto de partida para quem não quer começar do zero.
import type { z } from 'zod';
import { type esquemaEnfeite, esquemaLogo, LIMITE_NOME } from './enfeites.ts';
import { esquemaVaso, type Vaso } from './vaso.ts';

type E = z.input<typeof esquemaEnfeite>;
export const CATEGORIAS = {
  inteiros: 'Corpo inteiro',
  bichos: 'Bichinhos',
  festas: 'Datas especiais',
  formatos: 'Formatos',
  classicos: 'Clássicos',
} as const;

export interface Modelo {
  id: string;
  nome: string;
  categoria: keyof typeof CATEGORIAS;
  /** Palavras, sem acento, que pedem este modelo na descrição. */
  palavras: RegExp;
  vaso: Vaso;
}

const CORPO = {
  alturaMm: 90,
  diametroTopoMm: 100,
  diametroBaseMm: 78,
  barrigaMm: 9,
  torcaoGraus: 0,
  paredeMm: 2.6,
  textura: { tipo: 'lisa', quantidade: 16, profundidadeMm: 0 },
} satisfies z.input<typeof esquemaVaso>;

/** Atalho para as peças arredondadas, as mais usadas nos bichinhos. */
const bola = (
  angulo: number,
  altura: number,
  tamanho: number,
  proporcao: number,
  relevo: number,
  girar = 0,
): E => ({ peca: 'bola', angulo, altura, tamanho, proporcao, relevo, girar, par: angulo !== 0 });
const olhos = (angulo = 21, altura = 60, tamanho = 12): E => bola(angulo, altura, tamanho, 1.2, 2);
const patas = (tamanho = 24): E => bola(24, 5, tamanho, 0.75, 6);
const sorriso = (altura = 40, tamanho = 14, relevo = 1.8): E => ({
  peca: 'arco',
  altura,
  tamanho,
  relevo,
});

type Rascunho = Omit<Modelo, 'vaso'> & { vaso: z.input<typeof esquemaVaso> };
/** Cabeça redonda que serve de vaso, com o corpo embaixo. */
const CABECA = {
  alturaMm: 76,
  diametroTopoMm: 74,
  diametroBaseMm: 70,
  barrigaMm: 16,
  torcaoGraus: 0,
  paredeMm: 2.6,
  textura: CORPO.textura,
  pratinho: false,
} satisfies z.input<typeof esquemaVaso>;
/** Cuia aberta sobre o pescoço do bonequinho. */
const CUIA = {
  ...CABECA,
  alturaMm: 84,
  diametroTopoMm: 100,
  diametroBaseMm: 37,
  barrigaMm: 11,
  furos: { quantidade: 1, diametroMm: 7 },
} satisfies z.input<typeof esquemaVaso>;

/** Olhinhos fechados, sorrindo. */
const olhosFelizes = (angulo = 24, altura = 55, tamanho = 20): E => ({
  peca: 'arco',
  angulo,
  altura,
  tamanho,
  proporcao: 0.8,
  girar: 180,
  relevo: 1.8,
  par: true,
});
const bigodes = (altura = 38): E[] =>
  [
    [5, 10],
    [-3, -6],
  ].map(([d = 0, girar = 0]) => ({
    peca: 'retangulo',
    angulo: 50,
    altura: altura + d,
    tamanho: 22,
    proporcao: 0.09,
    girar,
    relevo: 1.5,
    par: true,
  }));
/** Boquinha de gato: dois sorrisos lado a lado, com o nariz em cima. */
const boquinha = (altura = 34): E[] => [
  { peca: 'arco', angulo: 6, altura, tamanho: 12.5, proporcao: 0.9, relevo: 2, par: true },
  bola(0, altura + 8, 9, 0.7, 3),
];
const laco = (tamanho = 48): E[] => [
  { peca: 'laco', altura: -16, tamanho, proporcao: 0.85, relevo: 7 },
  bola(0, -16, 12, 1, 8.4),
];

const RASCUNHOS: Rascunho[] = [
  {
    id: 'gatinho-sentado',
    nome: 'Gatinho sentado',
    categoria: 'inteiros',
    palavras: /\b(gat[aoi]\w*|felin\w+|miau)\b/,
    vaso: {
      ...CABECA,
      corpo: 'bichinho',
      enfeites: [
        { peca: 'orelha_pontuda', angulo: 48, tamanho: 48, proporcao: 0.8, par: true },
        olhosFelizes(),
        ...boquinha(),
        ...bigodes(),
        ...laco(),
      ],
    },
  },
  {
    id: 'cachorrinho-sentado',
    nome: 'Cachorrinho sentado',
    categoria: 'inteiros',
    palavras: /\b(cachorr\w+|dog|caozinho)\b/,
    vaso: {
      ...CABECA,
      corpo: 'bichinho',
      enfeites: [
        bola(68, 62, 30, 1.8, 6, -6),
        olhos(23, 58, 12),
        bola(0, 38, 40, 0.75, 4.5),
        bola(0, 47, 16, 0.7, 7.8),
        sorriso(33, 14, 6),
      ],
    },
  },
  {
    id: 'coelhinho-sentado',
    nome: 'Coelhinho sentado',
    categoria: 'inteiros',
    palavras: /\b(coelh\w+|pascoa)\b/,
    vaso: {
      ...CABECA,
      corpo: 'bichinho_pompom',
      enfeites: [
        { peca: 'orelha_longa', angulo: 30, tamanho: 31, proporcao: 2.3, par: true },
        olhosFelizes(),
        ...boquinha(),
        bola(42, 38, 15, 0.7, 1.6),
        ...laco(),
      ],
    },
  },
  {
    id: 'ursinho-sentado',
    nome: 'Ursinho sentado',
    categoria: 'inteiros',
    palavras: /\b(urs[oa]|ursinh\w+)\b/,
    vaso: {
      ...CABECA,
      corpo: 'bichinho_pompom',
      enfeites: [
        { peca: 'orelha_redonda', angulo: 52, tamanho: 42, proporcao: 0.85, par: true },
        olhos(23, 56, 10),
        bola(0, 37, 40, 0.75, 4.5),
        bola(0, 45, 15, 0.7, 7.5),
        sorriso(32, 13, 6),
        { peca: 'coracao', altura: -24, tamanho: 28, relevo: 5 },
      ],
    },
  },
  {
    id: 'raposinha-sentada',
    nome: 'Raposinha sentada',
    categoria: 'inteiros',
    palavras: /\brapos\w+/,
    vaso: {
      ...CABECA,
      corpo: 'bichinho',
      enfeites: [
        { peca: 'orelha_pontuda', angulo: 48, tamanho: 48, proporcao: 1.05, par: true },
        olhosFelizes(26, 56, 18),
        bola(36, 36, 20, 0.7, 1.8),
        bola(0, 34, 24, 0.75, 5),
        bola(0, 42, 11, 0.75, 7.5),
        ...laco(),
      ],
    },
  },
  {
    id: 'noel-sentado',
    nome: 'Papai Noel sentado',
    categoria: 'inteiros',
    palavras: /\b(papai noel|noel|santa claus)\b/,
    vaso: {
      ...CABECA,
      corpo: 'sentado',
      alturaMm: 86,
      diametroTopoMm: 92,
      diametroBaseMm: 52,
      barrigaMm: 16,
      enfeites: [
        { peca: 'faixa_fofa', altura: 89, tamanho: 20, relevo: 5 },
        olhosFelizes(20, 66, 15),
        bola(0, 32, 62, 0.6, 3.6),
        bola(36, 36, 27, 1, 4),
        bola(17, 23, 24, 0.8, 3.4),
        bola(13.5, 44, 33, 0.45, 7, -14),
        bola(0, 55, 18, 0.9, 8),
      ],
    },
  },
  {
    id: 'bonequinho',
    nome: 'Bonequinho',
    categoria: 'inteiros',
    palavras: /\b(bonequinh[oa]s?|pessoinha|homenzinho)\b/,
    vaso: { ...CUIA, corpo: 'sentado' },
  },
  {
    id: 'bonequinho-perna-dobrada',
    nome: 'Perna dobrada',
    categoria: 'inteiros',
    palavras: /\bpernas? (dobrad|cruzad)as?\b/,
    vaso: { ...CUIA, corpo: 'perna_dobrada' },
  },
  {
    id: 'bonequinho-feliz',
    nome: 'Bonequinho feliz',
    categoria: 'inteiros',
    palavras: /\bbonequinh[oa]s? (feliz|sorrindo|sorridente)\b/,
    vaso: {
      ...CUIA,
      corpo: 'perna_dobrada',
      enfeites: [olhosFelizes(19, 62, 16), sorriso(47, 22), bola(33, 50, 13, 0.7, 1.6)],
    },
  },
  {
    id: 'gatinho',
    nome: 'Gatinho',
    categoria: 'bichos',
    palavras: /\b(gat[aoi]\w*|felin\w+|miau)\b/,
    vaso: {
      ...CORPO,
      enfeites: [
        { peca: 'orelha_pontuda', angulo: 40, tamanho: 42, proporcao: 0.8, par: true },
        olhos(23, 60, 14),
        bola(6.5, 43, 14, 0.85, 3),
        bola(0, 51, 8, 0.7, 4.5),
        {
          peca: 'retangulo',
          angulo: 42,
          altura: 48,
          tamanho: 20,
          proporcao: 0.12,
          girar: 9,
          relevo: 1.8,
          par: true,
        },
        {
          peca: 'retangulo',
          angulo: 42,
          altura: 39,
          tamanho: 20,
          proporcao: 0.12,
          girar: -7,
          relevo: 1.8,
          par: true,
        },
        patas(),
      ],
    },
  },
  {
    id: 'cachorrinho',
    nome: 'Cachorrinho',
    categoria: 'bichos',
    palavras: /\b(cachorr\w+|dog|caozinho)\b/,
    vaso: {
      ...CORPO,
      enfeites: [
        bola(60, 68, 26, 1.9, 5, -8),
        olhos(20, 65, 12),
        bola(0, 44, 36, 0.72, 5),
        bola(0, 53, 14, 0.7, 8),
        { peca: 'coracao', altura: 29, tamanho: 12, relevo: 4 },
        patas(),
      ],
    },
  },
  {
    id: 'coelhinho',
    nome: 'Coelhinho',
    categoria: 'bichos',
    palavras: /\b(coelh\w+|pascoa)\b/,
    vaso: {
      ...CORPO,
      enfeites: [
        { peca: 'orelha_longa', angulo: 24, tamanho: 25, proporcao: 2.3, par: true },
        olhos(23, 60, 13),
        bola(6.5, 42, 14, 0.85, 3),
        { peca: 'coracao', altura: 52, tamanho: 9, relevo: 4 },
        { peca: 'retangulo', altura: 32, tamanho: 9, proporcao: 0.9, relevo: 2.4 },
        { peca: 'bola', angulo: 180, altura: 24, tamanho: 28, relevo: 11 },
        patas(26),
      ],
    },
  },
  {
    id: 'ursinho',
    nome: 'Ursinho',
    categoria: 'bichos',
    palavras: /\b(urs[oa]|ursinh\w+)\b/,
    vaso: {
      ...CORPO,
      enfeites: [
        { peca: 'orelha_redonda', angulo: 44, tamanho: 36, proporcao: 0.9, par: true },
        olhos(20, 62, 10),
        bola(0, 43, 36, 0.8, 4.5),
        bola(0, 51, 13, 0.75, 7),
        sorriso(38, 12, 5.6),
        bola(36, 46, 13, 0.7, 1.6),
        patas(26),
      ],
    },
  },
  {
    id: 'raposinha',
    nome: 'Raposinha',
    categoria: 'bichos',
    palavras: /\brapos\w+/,
    vaso: {
      ...CORPO,
      diametroBaseMm: 72,
      enfeites: [
        { peca: 'orelha_pontuda', angulo: 42, tamanho: 42, proporcao: 1.05, par: true },
        bola(36, 44, 18, 0.7, 1.8),
        olhos(23, 64, 11),
        bola(0, 41, 20, 0.8, 4.5),
        bola(0, 48, 10, 0.75, 6.5),
        patas(),
      ],
    },
  },
  {
    id: 'porquinho',
    nome: 'Porquinho',
    categoria: 'bichos',
    palavras: /\bporc[oa]\b|\bporquinh\w+/,
    vaso: {
      ...CORPO,
      barrigaMm: 13,
      enfeites: [
        { peca: 'orelha_pontuda', angulo: 38, tamanho: 28, proporcao: 0.7, par: true },
        olhos(23, 64, 11),
        { peca: 'circulo', altura: 47, tamanho: 28, proporcao: 0.76, relevo: 5 },
        {
          peca: 'circulo',
          angulo: 5.5,
          altura: 47,
          tamanho: 5.5,
          proporcao: 1.5,
          relevo: 7,
          par: true,
        },
        sorriso(28, 14),
        patas(),
      ],
    },
  },
  {
    id: 'corujinha',
    nome: 'Corujinha',
    categoria: 'bichos',
    palavras: /\bcoruj\w+/,
    vaso: {
      ...CORPO,
      alturaMm: 100,
      enfeites: [
        { peca: 'orelha_pontuda', angulo: 48, tamanho: 28, proporcao: 0.8, par: true },
        { peca: 'circulo', angulo: 19.5, altura: 65, tamanho: 33, relevo: 1.8, par: true },
        bola(19.5, 65, 15, 1, 4.5),
        bola(0, 54, 11, 1.2, 5),
        bola(80, 42, 36, 1.7, 3.5, 10),
        { peca: 'gota', angulo: 10, altura: 32, tamanho: 14, girar: 180, par: true },
        { peca: 'gota', altura: 18, tamanho: 14, girar: 180 },
        { peca: 'gota', angulo: 20, altura: 18, tamanho: 14, girar: 180, par: true },
      ],
    },
  },
  {
    id: 'sapinho',
    nome: 'Sapinho',
    categoria: 'bichos',
    palavras: /\bsap[oa]\b|\bsapinh\w+|\bperereca\b/,
    vaso: {
      ...CORPO,
      alturaMm: 80,
      diametroTopoMm: 104,
      barrigaMm: 11,
      enfeites: [
        { peca: 'orelha_redonda', angulo: 32, tamanho: 36, proporcao: 0.8, par: true },
        bola(32, 92, 18, 1, 4),
        { peca: 'arco', altura: 48, tamanho: 48, proporcao: 0.6, relevo: 1.8 },
        bola(44, 52, 13, 0.7, 1.6),
        patas(32),
      ],
    },
  },
  {
    id: 'papai-noel',
    nome: 'Papai Noel',
    categoria: 'festas',
    palavras: /\b(papai noel|noel|santa claus)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 112,
      diametroBaseMm: 86,
      enfeites: [
        { peca: 'faixa_fofa', altura: 90, tamanho: 19, relevo: 5 },
        bola(18, 76, 17, 0.36, 2.6, -10),
        olhos(17, 66, 10),
        // Barba em cachos
        bola(0, 34, 62, 0.75, 4),
        bola(38, 46, 28, 0.95, 4),
        bola(31, 28, 28, 0.95, 4.5),
        bola(12, 17, 26, 0.95, 5),
        // Bigode, nariz e sorriso
        bola(13.5, 48, 32, 0.45, 7, -14),
        bola(0, 57, 17, 0.9, 8),
        sorriso(36, 13, 5.5),
      ],
    },
  },
  {
    id: 'rena',
    nome: 'Rena',
    categoria: 'festas',
    palavras: /\b(renas?|rudolph|alce|cervo)\b/,
    vaso: {
      ...CORPO,
      paredeMm: 3.2,
      enfeites: [
        { peca: 'galhada', angulo: 34, tamanho: 42, proporcao: 1.05, par: true },
        olhos(20, 66, 12),
        bola(0, 44, 38, 0.85, 4.5),
        bola(0, 52, 19, 0.95, 9),
        sorriso(36, 14, 5.5),
        patas(),
      ],
    },
  },
  {
    id: 'boneco-de-neve',
    nome: 'Boneco de neve',
    categoria: 'festas',
    palavras: /\b(bonec[oa] de neve|snowman)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 112,
      barrigaMm: 13,
      enfeites: [
        olhos(16, 80, 10),
        bola(0, 71, 10, 0.9, 12),
        bola(7, 60, 5, 1, 2),
        bola(15, 63, 5, 1, 2),
        { peca: 'faixa', altura: 47, tamanho: 13, relevo: 3.5 },
        {
          peca: 'retangulo',
          angulo: 22,
          altura: 33,
          tamanho: 14,
          proporcao: 1.8,
          girar: 8,
          relevo: 3.5,
        },
        bola(0, 31, 9, 1, 2.6),
        bola(0, 16, 9, 1, 2.6),
      ],
    },
  },
  {
    id: 'abobora',
    nome: 'Abóbora',
    categoria: 'festas',
    palavras: /\b(abobora|halloween)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 88,
      diametroTopoMm: 92,
      diametroBaseMm: 78,
      barrigaMm: 16,
      textura: { tipo: 'canelada', quantidade: 12, profundidadeMm: 3 },
      enfeites: [
        { peca: 'triangulo', angulo: 23, altura: 64, tamanho: 22, relevo: 2, par: true },
        { peca: 'triangulo', altura: 50, tamanho: 11, relevo: 2 },
        { peca: 'arco', altura: 35, tamanho: 54, proporcao: 0.7, relevo: 2 },
      ],
    },
  },
  {
    id: 'amor',
    nome: 'Coração',
    categoria: 'festas',
    palavras: /\b(namorad\w+|apaixonad\w+|(vaso|formato) (de|em) coracao)\b/,
    vaso: {
      ...CORPO,
      formato: 'coracao',
      diametroTopoMm: 120,
      diametroBaseMm: 104,
      barrigaMm: 4,
      paredeMm: 2.2,
    },
  },
  {
    id: 'flor',
    nome: 'Flor',
    categoria: 'formatos',
    palavras: /\b(formato de flor|petalas?|margarida)\b/,
    vaso: {
      ...CORPO,
      formato: 'flor',
      diametroTopoMm: 120,
      diametroBaseMm: 88,
      barrigaMm: 4,
      paredeMm: 2,
    },
  },
  {
    id: 'estrela',
    nome: 'Estrela',
    categoria: 'formatos',
    palavras: /\bestrela\b/,
    vaso: {
      ...CORPO,
      formato: 'estrela',
      diametroTopoMm: 128,
      diametroBaseMm: 104,
      barrigaMm: 0,
      torcaoGraus: 36,
      paredeMm: 2,
    },
  },
  {
    id: 'hexagonal',
    nome: 'Colmeia',
    categoria: 'formatos',
    palavras: /\b(hexagon\w+|colmeia|sextavado)\b/,
    vaso: { ...CORPO, formato: 'hexagonal', barrigaMm: 0, paredeMm: 2 },
  },
  {
    id: 'quadrado-torcido',
    nome: 'Quadrado torcido',
    categoria: 'formatos',
    palavras: /\bquadrad[oa]\b/,
    vaso: {
      ...CORPO,
      formato: 'quadrado',
      alturaMm: 110,
      diametroTopoMm: 92,
      diametroBaseMm: 78,
      barrigaMm: 3,
      torcaoGraus: 45,
      paredeMm: 2,
    },
  },
  { id: 'onda', nome: 'Onda', categoria: 'classicos', palavras: /\bmodelo onda\b/, vaso: {} },
  {
    id: 'concha',
    nome: 'Concha',
    categoria: 'classicos',
    palavras: /\bmodelo concha\b/,
    vaso: {
      alturaMm: 80,
      diametroTopoMm: 110,
      diametroBaseMm: 82,
      barrigaMm: 6,
      torcaoGraus: 45,
      textura: { tipo: 'canelada', quantidade: 22, profundidadeMm: 3 },
    },
  },
  {
    id: 'diamante',
    nome: 'Diamante',
    categoria: 'classicos',
    palavras: /\b(diamante|lapidado)\b/,
    vaso: {
      alturaMm: 95,
      barrigaMm: 8,
      torcaoGraus: 45,
      textura: { tipo: 'facetas', quantidade: 9, profundidadeMm: 0 },
    },
  },
];

export const MODELOS: Modelo[] = RASCUNHOS.map((m) => ({ ...m, vaso: esquemaVaso.parse(m.vaso) }));

const temFigura = (v: Vaso) => v.enfeites.length > 0;
const ehFigura = (v: Vaso) => temFigura(v) || v.corpo !== 'nenhum';

/** Nome e logo dividem a altura quando os dois existem, para um não cobrir o outro. */
function arrumar(v: Vaso): Vaso {
  const angulo = temFigura(v) ? 180 : 0; // com carinha na frente, a marca vai para trás
  const juntos = v.nome.texto.trim() !== '' && v.logo !== null;
  return {
    ...v,
    nome: { ...v.nome, angulo, altura: juntos ? 22 : 50 },
    logo: v.logo && {
      ...v.logo,
      angulo,
      altura: juntos ? 62 : 50,
      tamanho: juntos ? 36 : v.logo.tamanho,
    },
  };
}

/** Figuras que combinam com a descrição (minúscula e sem acento), da mais à menos parecida. */
export const figurasPara = (descricao: string) =>
  MODELOS.filter((m) => ehFigura(m.vaso) && m.palavras.test(descricao));

/** Troca o desenho, mantendo o que a pessoa já personalizou. */
export const aplicarModelo = (m: Modelo, atual: Vaso): Vaso =>
  arrumar({ ...m.vaso, nome: atual.nome, logo: atual.logo, ambiente: atual.ambiente });

export function comNome(v: Vaso, texto: string): Vaso {
  const limpo = [...texto.normalize('NFC')]
    .filter((c) => /[\p{Script=Latin}\d &!?.,'♥-]/u.test(c))
    .slice(0, LIMITE_NOME)
    .join('');
  const novo = { ...v, nome: { ...v.nome, texto: limpo } };
  return !v.nome.texto.trim() === !limpo.trim() ? novo : arrumar(novo);
}

export function comLogo(v: Vaso, contornos: number[][] | null): Vaso {
  const logo = contornos && esquemaLogo.parse({ ...v.logo, contornos });
  return !v.logo === !logo ? { ...v, logo } : arrumar({ ...v, logo });
}

/** Qual modelo pronto está em uso, sem contar o que foi personalizado. */
export function modeloDe(v: Vaso): Modelo | undefined {
  const chave = ({ nome: _n, logo: _l, ambiente: _a, ...resto }: Vaso) => JSON.stringify(resto);
  const atual = chave(v);
  return MODELOS.find((m) => chave(m.vaso) === atual);
}
