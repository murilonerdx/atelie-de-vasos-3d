// Modelos prontos: ponto de partida para quem não quer começar do zero.
import type { z } from 'zod';
import {
  ehSimbolo,
  esquemaEnfeite,
  esquemaLogo,
  LIMITE_NOME,
  type Peca,
  SIGNOS,
  SIMBOLOS,
  type Signo,
  type Simbolo,
} from './enfeites.ts';
import { esquemaVaso, type Vaso } from './vaso.ts';

type E = z.input<typeof esquemaEnfeite>;
export const CATEGORIAS = {
  recortes: 'Camadas e recortes',
  livres: 'Fora do padrão',
  nostalgia: 'Casa de vó',
  inteiros: 'Corpo inteiro',
  espirituais: 'Espirituais',
  orixas: 'Orixás',
  signos: 'Signos',
  paixoes: 'Paixões e profissões',
  bichos: 'Bichinhos',
  temas: 'Temas',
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

/** Vaso liso, de lados suaves, que deixa o símbolo aparecer. */
const SERENO = {
  ...CORPO,
  alturaMm: 100,
  diametroTopoMm: 104,
  diametroBaseMm: 84,
  barrigaMm: 7,
} satisfies z.input<typeof esquemaVaso>;
const simbolo = (peca: Simbolo, altura = 50, tamanho = 58, angulo = 0): E => ({
  peca,
  altura,
  tamanho,
  angulo,
  relevo: 2.6,
});
const filete = (altura: number, tamanho = 3.5): E => ({
  peca: 'faixa',
  altura,
  tamanho,
  relevo: 1.6,
});
/** Olhos baixos, de quem está em paz. */
const olhosSerenos = (angulo = 21, altura = 52, tamanho = 20): E => ({
  peca: 'arco',
  angulo,
  altura,
  tamanho,
  proporcao: 0.55,
  relevo: 1.8,
  par: true,
});
const coroaDe = (n: number, tamanho: number, proporcao: number): E[] =>
  Array.from({ length: n }, (_, i) => ({
    peca: 'orelha_pontuda',
    angulo: (((360 / n) * i + 180) % 360) - 180,
    tamanho,
    proporcao,
  }));
/** Um vaso com um símbolo na frente: o caso mais comum da linha espiritual. */
const comSimboloNaFrente = (
  id: string,
  nome: string,
  peca: Simbolo,
  palavras: RegExp,
  extra: z.input<typeof esquemaVaso> = {},
  tamanho = 58,
): Rascunho => ({
  id,
  nome,
  categoria: 'espirituais',
  palavras,
  vaso: { ...SERENO, enfeites: [simbolo(peca, 50, tamanho)], ...extra },
});

/** Estrelinhas soltas em volta do signo, sem encostar nele. */
const CEU: E[] = [
  [54, 74, 11],
  [76, 40, 15],
  [104, 68, 9],
  [130, 36, 12],
  [158, 70, 14],
].map(([angulo, altura, tamanho]) => ({
  peca: 'estrela',
  angulo,
  altura,
  tamanho,
  relevo: 2,
  par: true,
}));
const PEDIDO_DE_SIGNO: Record<Signo, string> = {
  aries: 'aries|arian[oa]',
  touro: 'signo (de )?touro|taurin[oa]',
  gemeos: 'signo (de )?gemeos|geminian[oa]',
  cancer: 'signo (de )?cancer|cancerian[oa]',
  leao: 'signo (de )?leao|leonin[oa]',
  virgem: 'signo (de )?virgem|virginian[oa]',
  libra: 'libra|librian[oa]',
  escorpiao: 'escorpiao|escorpian[oa]',
  sagitario: 'sagitario|sagitarian[oa]',
  capricornio: 'capricornio|capricornian[oa]',
  aquario: 'signo (de )?aquario|aquarian[oa]',
  peixes: 'signo (de )?peixes|piscian[oa]',
};
const DOS_SIGNOS: Rascunho[] = (Object.keys(SIGNOS) as Signo[]).map((id) => ({
  id: `signo-${id}`,
  nome: SIGNOS[id],
  categoria: 'signos',
  palavras: new RegExp(`\\b(${PEDIDO_DE_SIGNO[id]})\\b`),
  vaso: { ...SERENO, enfeites: [simbolo(id, 52, 52), ...CEU] },
}));

const emVolta = (peca: Peca, n: number, tamanho: number, altura: number, relevo = 2.4): E[] =>
  Array.from({ length: n }, (_, i) => ({
    peca,
    angulo: (((360 / n) * (i + 0.5) + 180) % 360) - 180,
    altura,
    tamanho,
    relevo,
  }));
const DAS_PAIXOES: Rascunho[] = [
  {
    id: 'amor-de-pet',
    nome: 'Amor de pet',
    categoria: 'paixoes',
    palavras: /\b(patinhas?|pets?|veterinari\w+|pet ?shop)\b/,
    vaso: {
      ...SERENO,
      enfeites: [
        simbolo('patinha', 54, 52),
        ...[62, 98, 134].map(
          (angulo, i): E => ({ ...simbolo('patinha', i % 2 ? 34 : 68, 21, angulo), par: true }),
        ),
      ],
    },
  },
  {
    id: 'cafezinho',
    nome: 'Cafezinho',
    categoria: 'paixoes',
    palavras: /\b(cafe|cafezinho|cafeteria|xicara|padaria|confeitaria)\b/,
    vaso: { ...SERENO, enfeites: [simbolo('xicara', 52, 56), filete(88, 4), filete(12, 4)] },
  },
  {
    id: 'musica',
    nome: 'Música',
    categoria: 'paixoes',
    palavras: /\b(music\w+|nota musical|cantor\w*|violao|piano)\b/,
    vaso: {
      ...SERENO,
      enfeites: [
        simbolo('nota_musical', 52, 50),
        ...[66, 108, 150].map(
          (angulo, i): E => ({
            ...simbolo('nota_musical', i % 2 ? 34 : 66, 22, angulo),
            par: true,
          }),
        ),
      ],
    },
  },
  {
    id: 'leitura',
    nome: 'Amor por livros',
    categoria: 'paixoes',
    palavras: /\b(livros?|leitura|leitora?|professora?|biblioteca|livraria)\b/,
    vaso: { ...SERENO, enfeites: [simbolo('livro', 50, 62), filete(88, 4), filete(12, 4)] },
  },
  {
    id: 'infinito',
    nome: 'Para sempre',
    categoria: 'paixoes',
    palavras: /\b(infinito|para sempre|casal|casamento|noiv[oa]s?|alianca)\b/,
    vaso: {
      ...SERENO,
      enfeites: [simbolo('infinito', 54, 64), ...emVolta('coracao', 10, 13, 16, 2)],
    },
  },
  {
    id: 'borboletas',
    nome: 'Borboletas',
    categoria: 'paixoes',
    palavras: /\b(borboletas?)\b/,
    vaso: {
      ...SERENO,
      enfeites: [
        simbolo('borboleta', 54, 54),
        ...[64, 104, 146].map(
          (angulo, i): E => ({
            ...simbolo('borboleta', i % 2 ? 34 : 68, 26, angulo),
            girar: i % 2 ? 14 : -14,
            par: true,
          }),
        ),
      ],
    },
  },
  {
    id: 'saude',
    nome: 'Cuidar com amor',
    categoria: 'paixoes',
    palavras: /\b(saude|medic[oa]s?|enfermeir[oa]s?|hospital|batimentos?|clinica)\b/,
    vaso: { ...SERENO, enfeites: [simbolo('batimento', 52, 56), filete(88, 4), filete(12, 4)] },
  },
  {
    id: 'dentinho',
    nome: 'Dentinho feliz',
    categoria: 'paixoes',
    palavras: /\b(dentes?|dentinhos?|dentistas?|odonto\w*)\b/,
    vaso: {
      ...SERENO,
      enfeites: [simbolo('dente', 52, 48), ...emVolta('estrela', 8, 12, 88, 1.8)],
    },
  },
];

/** Fio de contas em volta da boca do vaso. */
const CONTAS = emVolta('circulo', 28, 9.5, 87, 3.4);
const doOrixa = (
  id: string,
  nome: string,
  peca: Simbolo,
  palavras: RegExp,
  tamanho = 60,
): Rascunho => ({
  id,
  nome,
  categoria: 'orixas',
  palavras,
  vaso: { ...SERENO, alturaMm: 112, enfeites: [simbolo(peca, 45, tamanho), ...CONTAS] },
});
const DOS_ORIXAS: Rascunho[] = [
  doOrixa('oxala', 'Oxalá', 'cajado', /\b(oxala|orixas?|umband\w*|candomble|axe)\b/),
  doOrixa('iemanja', 'Iemanjá', 'ondas', /\b([iy]emanja|rainha do mar)\b/, 64),
  doOrixa('oxum', 'Oxum', 'abebe', /\b(oxum|abebe)\b/),
  doOrixa('ogum', 'Ogum', 'espada', /\b(ogum|sao jorge)\b/),
  doOrixa('iansa', 'Iansã', 'raio', /\b(iansa|oya|santa barbara)\b/, 58),
  doOrixa('xango', 'Xangô', 'machado_duplo', /\bxango\b/, 56),
  doOrixa('oxossi', 'Oxóssi', 'arco_e_flecha', /\b(oxossi|sao sebastiao)\b/, 58),
  doOrixa('ossain', 'Ossain', 'folhas', /\b(ossain|ossaim|folhas sagradas)\b/),
];
/** Um vaso por chakra: vendem sozinhos ou em kit de sete. */
const DOS_CHAKRAS: Rascunho[] = (
  [
    ['raiz', 'raiz|basico'],
    ['sacral', 'sacral|umbilical'],
    ['plexo', 'plexo( solar)?'],
    ['coracao', 'coracao|cardiaco'],
    ['garganta', 'garganta|laringeo'],
    ['testa', 'testa|frontal'],
    ['coroa', 'coroa|coronario'],
  ] as const
).map(([id, pedido]) => ({
  id: `chakra-${id}`,
  nome: SIMBOLOS[`chakra_${id}`],
  categoria: 'espirituais',
  palavras: new RegExp(`\\bchakra (d[ao] )?(${pedido})\\b`),
  vaso: { ...SERENO, enfeites: [simbolo(`chakra_${id}`, 50, 64), filete(91), filete(9)] },
}));
const daRuna = (id: 'protecao' | 'fartura' | 'alegria' | 'uniao'): Rascunho => ({
  id: `runa-${id}`,
  nome: SIMBOLOS[`runa_${id}`],
  categoria: 'espirituais',
  palavras: new RegExp(`\\brunas?( d[ae])? ${id}\\b`),
  vaso: { ...SERENO, enfeites: [simbolo(`runa_${id}`, 50, 58), filete(91), filete(9)] },
});

const ESPIRITUAIS: Rascunho[] = [
  ...DOS_CHAKRAS,
  daRuna('protecao'),
  daRuna('fartura'),
  daRuna('alegria'),
  daRuna('uniao'),
  comSimboloNaFrente(
    'cristais',
    'Cristais',
    'cristal',
    /\b(crista(l|is)|quartzo|ametista)\b/,
    {},
    66,
  ),
  comSimboloNaFrente('olho-de-horus', 'Olho de Hórus', 'olho_de_horus', /\bhorus\b/, {}, 70),
  comSimboloNaFrente(
    'serpente',
    'Serpente do infinito',
    'serpente',
    /\b(ouroboros|serpente|cobra|renovacao)\b/,
    {},
    66,
  ),
  comSimboloNaFrente(
    'espiral-tripla',
    'Espiral tripla',
    'espiral_tripla',
    /\b(espiral tripla|triskle|triskelion|triskel)\b/,
    {},
    70,
  ),
  {
    id: 'buda-meditando',
    nome: 'Buda meditando',
    categoria: 'espirituais',
    palavras: /\b(buda|budis\w+|buddha)\b/,
    vaso: {
      ...CABECA,
      corpo: 'meditando',
      alturaMm: 80,
      diametroTopoMm: 80,
      diametroBaseMm: 56,
      barrigaMm: 15,
      enfeites: [
        { peca: 'faixa_fofa', altura: 84, tamanho: 13, relevo: 3 },
        { peca: 'faixa_fofa', altura: 95, tamanho: 13, relevo: 3 },
        olhosSerenos(),
        bola(0, 68, 6, 1, 2),
        bola(0, 45, 11, 1.5, 4),
        sorriso(29, 20, 1.8),
        bola(82, 48, 15, 2.3, 4),
      ],
    },
  },
  {
    id: 'buda',
    nome: 'Rosto de Buda',
    categoria: 'espirituais',
    palavras: /\b(buda|budis\w+|buddha)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 112,
      diametroTopoMm: 98,
      diametroBaseMm: 74,
      barrigaMm: 12,
      enfeites: [
        { peca: 'faixa_fofa', altura: 78, tamanho: 11, relevo: 3 },
        { peca: 'faixa_fofa', altura: 87, tamanho: 11, relevo: 3 },
        { peca: 'faixa_fofa', altura: 96, tamanho: 11, relevo: 3 },
        olhosSerenos(21, 53, 23),
        bola(0, 66, 7, 1, 2),
        bola(0, 45, 12, 1.8, 4.5),
        sorriso(26, 23, 2),
        bola(82, 45, 16, 2.6, 4),
      ],
    },
  },
  {
    id: 'ganesha',
    nome: 'Ganesha',
    categoria: 'espirituais',
    palavras: /\b(ganesh\w*|hindu\w*)\b/,
    vaso: {
      ...CABECA,
      corpo: 'meditando',
      alturaMm: 80,
      diametroTopoMm: 82,
      diametroBaseMm: 58,
      barrigaMm: 15,
      enfeites: [
        ...coroaDe(9, 24, 0.75),
        filete(90, 6),
        olhos(23, 56, 11),
        bola(0, 74, 8, 1.3, 2),
        bola(0, 48, 21, 1.1, 7),
        bola(0, 33, 16, 1.2, 7),
        bola(74, 52, 44, 1.25, 4),
        bola(17, 38, 8, 1.5, 3.4, 20),
      ],
    },
  },
  {
    id: 'anjinho',
    nome: 'Anjinho',
    categoria: 'espirituais',
    palavras: /\b(anj[oa]s?|anjinh\w+|querubi\w+|arcanj\w+)\b/,
    vaso: {
      ...CABECA,
      corpo: 'anjinho',
      alturaMm: 80,
      diametroTopoMm: 84,
      diametroBaseMm: 52,
      barrigaMm: 15,
      enfeites: [
        { peca: 'aureola', angulo: 180, tamanho: 66, proporcao: 0.62 },
        olhosFelizes(22, 54, 19),
        sorriso(34, 18),
        bola(37, 42, 14, 0.7, 1.6),
      ],
    },
  },
  {
    id: 'meditando',
    nome: 'Meditando',
    categoria: 'espirituais',
    palavras: /\b(medita\w*|yoga|ioga|zen)\b/,
    vaso: {
      ...CUIA,
      corpo: 'meditando',
      enfeites: [olhosSerenos(19, 60, 17), sorriso(45, 18), simbolo('lotus', 82, 26)],
    },
  },
  comSimboloNaFrente('lotus', 'Flor de lótus', 'lotus', /\blotus\b/, {
    enfeites: [{ ...simbolo('lotus', 50, 70), relevo: 1.9 }],
  }),
  comSimboloNaFrente('mandala', 'Mandala', 'mandala', /\bmandalas?\b/, { alturaMm: 108 }, 74),
  comSimboloNaFrente('om', 'Om', 'om', /\b(om|aum|mantra)\b/),
  {
    id: 'sete-chakras',
    nome: 'Sete chakras',
    categoria: 'espirituais',
    palavras: /\b(chakras?|chacras?)\b/,
    vaso: {
      ...SERENO,
      alturaMm: 170,
      diametroTopoMm: 100,
      diametroBaseMm: 88,
      barrigaMm: 5,
      enfeites: Array.from({ length: 7 }, (_, i) => simbolo('chakra', 11 + i * 13, 20)),
    },
  },
  comSimboloNaFrente('yin-yang', 'Yin-yang', 'yin_yang', /\b(yin|yang|tao\w*)\b/),
  comSimboloNaFrente('dharma', 'Roda do Dharma', 'roda_do_dharma', /\bdh?arma\b/, {}, 62),
  comSimboloNaFrente('hamsa', 'Hamsá', 'hamsa', /\b(hamsa|mao de fatima)\b/, {}, 60),
  {
    id: 'olho-grego',
    nome: 'Olho grego',
    categoria: 'espirituais',
    palavras: /\b(olho (grego|turco)|mau olhado|protecao)\b/,
    vaso: {
      ...SERENO,
      enfeites: [0, 60, 120, 180, -120, -60].map((a) => simbolo('olho_grego', 50, 42, a)),
    },
  },
  comSimboloNaFrente(
    'terceiro-olho',
    'Terceiro olho',
    'terceiro_olho',
    /\b(terceiro olho|intuicao)\b/,
    {},
    70,
  ),
  {
    id: 'fases-da-lua',
    nome: 'Fases da lua',
    categoria: 'espirituais',
    palavras: /\b(fases da lua|lunar|bruxa|bruxinha|wicca\w*|lua)\b/,
    vaso: {
      ...SERENO,
      enfeites: [
        { peca: 'circulo', altura: 52, tamanho: 34, relevo: 2.2 },
        { peca: 'lua', angulo: -40, altura: 52, tamanho: 27, relevo: 1.8, par: true },
        { peca: 'lua', angulo: -72, altura: 52, tamanho: 19, relevo: 1.8, par: true },
        { peca: 'estrela', angulo: 21, altura: 80, tamanho: 8, relevo: 1.5, par: true },
        { peca: 'estrela', angulo: 21, altura: 24, tamanho: 8, relevo: 1.5, par: true },
        { peca: 'estrela', altura: 84, tamanho: 10, relevo: 1.5 },
      ],
    },
  },
  {
    id: 'sol-e-lua',
    nome: 'Sol e lua',
    categoria: 'espirituais',
    palavras: /\b(sol e (a )?lua|sol|solar)\b/,
    vaso: {
      ...SERENO,
      enfeites: [
        simbolo('sol', 52, 62, 0),
        simbolo('lua', 52, 44, 180),
        { peca: 'estrela', angulo: 70, altura: 70, tamanho: 11, par: true },
        { peca: 'estrela', angulo: 95, altura: 40, tamanho: 9, par: true },
        { peca: 'estrela', angulo: 120, altura: 74, tamanho: 7, par: true },
      ],
    },
  },
  comSimboloNaFrente('flor-da-vida', 'Flor da vida', 'flor_da_vida', /\bflor da vida\b/, {}, 72),
  comSimboloNaFrente(
    'arvore-da-vida',
    'Árvore da vida',
    'arvore_da_vida',
    /\barvore da vida\b/,
    { alturaMm: 112 },
    80,
  ),
  comSimboloNaFrente(
    'nossa-senhora',
    'Nossa Senhora',
    'nossa_senhora',
    /\b(nossa senhora|virgem maria|santa|aparecida|fatima)\b/,
    { alturaMm: 125, diametroTopoMm: 100, diametroBaseMm: 84 },
    64,
  ),
  comSimboloNaFrente(
    'sagrado-coracao',
    'Sagrado Coração',
    'sagrado_coracao',
    /\bsagrado coracao\b/,
    { alturaMm: 112 },
    64,
  ),
  comSimboloNaFrente(
    'terco',
    'Terço',
    'terco',
    /\b(terco|rosario|catolic\w+)\b/,
    { alturaMm: 125, diametroBaseMm: 88 },
    66,
  ),
  comSimboloNaFrente(
    'cruz',
    'Cruz',
    'cruz',
    /\b(cruz|crist[ao]\w*|jesus|cristo|evangelic\w+)\b/,
    { formato: 'quadrado', barrigaMm: 0, diametroTopoMm: 98, diametroBaseMm: 86 },
    44,
  ),
  comSimboloNaFrente(
    'pomba-da-paz',
    'Pomba da paz',
    'pomba',
    /\b(pomb[ao]|espirito santo|paz|divino)\b/,
    {},
    76,
  ),
  comSimboloNaFrente('peixe-cristao', 'Peixe cristão', 'peixe', /\bpeixe crista[o]?\b/, {}, 66),
  comSimboloNaFrente(
    'estrela-de-davi',
    'Estrela de Davi',
    'hexagrama',
    /\b(estrela de davi|judai\w+|jude[ua]|hexagrama)\b/,
    { formato: 'hexagonal', barrigaMm: 0 },
    46,
  ),
  comSimboloNaFrente(
    'lua-e-estrela',
    'Lua e estrela',
    'lua_estrela',
    /\b(lua e (a )?estrela|isla\w*|muculman\w+)\b/,
  ),
  comSimboloNaFrente(
    'pentagrama',
    'Pentagrama',
    'pentagrama',
    /\b(pentagrama|pentaculo|pagao|paga)\b/,
  ),
  comSimboloNaFrente(
    'triquetra',
    'Triquetra celta',
    'triquetra',
    /\b(triquetra|celta|celtic\w*)\b/,
  ),
  comSimboloNaFrente('ankh', 'Ankh', 'ankh', /\b(ankh|egipci\w+|egito)\b/, { alturaMm: 115 }, 48),
  comSimboloNaFrente('buzio', 'Búzios', 'buzio', /\b(buzios?|ifa)\b/, {
    enfeites: [
      ...[-120, -72, -24, 24, 72, 120, 168].map((a) => simbolo('buzio', 54, 24, a)),
      filete(80, 4),
      filete(24, 4),
    ],
  }),
  comSimboloNaFrente('vela', 'Vela', 'vela', /\b(velas?|oracao|fe)\b/, { alturaMm: 112 }, 58),
  comSimboloNaFrente('asas-de-anjo', 'Asas de anjo', 'asas', /\basas?\b/, {}, 80),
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
  ...DOS_ORIXAS,
  ...ESPIRITUAIS,
  ...DOS_SIGNOS,
  ...DAS_PAIXOES,
  {
    id: 'elefantinho-sentado',
    nome: 'Elefantinho sentado',
    categoria: 'inteiros',
    palavras: /\belefant\w+/,
    vaso: {
      ...CABECA,
      corpo: 'bichinho_pompom',
      enfeites: [
        olhosFelizes(24, 56, 18),
        bola(0, 48, 20, 1.1, 8),
        bola(0, 28, 15, 1.4, 9),
        bola(76, 52, 46, 1.2, 4.5),
        bola(38, 40, 14, 0.7, 1.6),
      ],
    },
  },
  {
    id: 'pandinha-sentado',
    nome: 'Pandinha sentado',
    categoria: 'inteiros',
    palavras: /\bpand\w+/,
    vaso: {
      ...CABECA,
      corpo: 'bichinho_pompom',
      enfeites: [
        { peca: 'orelha_redonda', angulo: 52, tamanho: 40, proporcao: 0.85, par: true },
        bola(23, 54, 25, 1.2, 2, -24),
        bola(22, 56, 9, 1.1, 4.6),
        bola(0, 41, 14, 0.7, 4),
        sorriso(32, 14),
      ],
    },
  },
  {
    id: 'unicornio-sentado',
    nome: 'Unicórnio sentado',
    categoria: 'inteiros',
    palavras: /\bunicorni\w+/,
    vaso: {
      ...CABECA,
      corpo: 'bichinho',
      enfeites: [
        { peca: 'orelha_pontuda', angulo: 0, tamanho: 20, proporcao: 2.3 },
        { peca: 'orelha_pontuda', angulo: 48, tamanho: 30, proporcao: 1.05, par: true },
        olhosFelizes(25, 57, 19),
        bola(0, 32, 40, 0.65, 4),
        bola(8, 35, 5, 1.2, 5.6),
        bola(16, 86, 18, 0.8, 4),
        bola(38, 42, 13, 0.7, 1.6),
        { peca: 'estrela', altura: -24, tamanho: 22, relevo: 4 },
      ],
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
    id: 'pinguim',
    nome: 'Pinguim',
    categoria: 'bichos',
    palavras: /\bpingui\w+/,
    vaso: {
      ...CORPO,
      alturaMm: 108,
      barrigaMm: 12,
      enfeites: [
        { peca: 'coracao', altura: 50, tamanho: 76, proporcao: 0.95, relevo: 1.4 },
        bola(15, 63, 10, 1.2, 3.6),
        bola(0, 53, 14, 0.75, 6),
        bola(36, 53, 11, 0.7, 2.6),
        bola(82, 42, 24, 2.2, 3.5, 10),
        patas(26),
      ],
    },
  },
  {
    id: 'leaozinho',
    nome: 'Leãozinho',
    categoria: 'bichos',
    palavras: /\b(leao|leaozinho|leoa)\b/,
    vaso: {
      ...CORPO,
      enfeites: [
        { peca: 'faixa_fofa', altura: 88, tamanho: 21, relevo: 6 },
        bola(66, 62, 28, 1, 6),
        bola(70, 38, 28, 1, 6),
        olhos(20, 62, 12),
        bola(6.5, 42, 15, 0.85, 3.4),
        bola(0, 51, 11, 0.7, 5),
        patas(26),
      ],
    },
  },
  {
    id: 'dinossauro',
    nome: 'Dinossauro',
    categoria: 'bichos',
    palavras: /\b(dino\w*|dragao|dragaozinho)\b/,
    vaso: {
      ...CORPO,
      enfeites: [
        ...[-160, 180, 160, 130, -130].map(
          (angulo): E => ({ peca: 'orelha_pontuda', angulo, tamanho: 26, proporcao: 0.9 }),
        ),
        olhos(26, 66, 14),
        bola(6, 50, 5, 1, 2),
        { peca: 'arco', altura: 38, tamanho: 48, proporcao: 0.55, relevo: 1.8 },
        bola(42, 46, 13, 0.7, 1.6),
        patas(30),
      ],
    },
  },
  {
    id: 'robozinho',
    nome: 'Robozinho',
    categoria: 'temas',
    palavras: /\brobo\w*/,
    vaso: {
      ...CORPO,
      formato: 'quadrado',
      barrigaMm: 0,
      diametroTopoMm: 98,
      diametroBaseMm: 90,
      enfeites: [
        { peca: 'circulo', angulo: 19, altura: 64, tamanho: 25, relevo: 3, par: true },
        { peca: 'circulo', angulo: 19, altura: 64, tamanho: 11, relevo: 5, par: true },
        { peca: 'retangulo', altura: 34, tamanho: 44, proporcao: 0.32, relevo: 2 },
        ...[-14, 0, 14].map(
          (angulo): E => ({
            peca: 'retangulo',
            angulo,
            altura: 34,
            tamanho: 7,
            proporcao: 1.3,
            relevo: 3.6,
          }),
        ),
        { peca: 'circulo', angulo: 90, altura: 50, tamanho: 26, relevo: 5, par: true },
      ],
    },
  },
  {
    id: 'cacto',
    nome: 'Cacto feliz',
    categoria: 'temas',
    palavras: /\bcact\w+/,
    vaso: {
      ...CORPO,
      textura: { tipo: 'canelada', quantidade: 14, profundidadeMm: 2 },
      enfeites: [
        olhosFelizes(19, 58, 17),
        sorriso(42, 18),
        { peca: 'coracao', angulo: 34, altura: 84, tamanho: 18, relevo: 3.5 },
      ],
    },
  },
  {
    id: 'espaco',
    nome: 'Espaço',
    categoria: 'temas',
    palavras: /\b(espac\w+|planetas?|galaxia|astronaut\w+)\b/,
    vaso: {
      ...SERENO,
      enfeites: [
        bola(0, 50, 46, 1, 4),
        { peca: 'circulo', altura: 50, tamanho: 80, proporcao: 0.18, girar: 18, relevo: 5.5 },
        bola(62, 70, 15, 1, 4),
        { peca: 'lua', angulo: -78, altura: 34, tamanho: 24 },
        { peca: 'estrela', angulo: 42, altura: 24, tamanho: 11, par: true },
        { peca: 'estrela', angulo: -40, altura: 80, tamanho: 9 },
        { peca: 'estrela', angulo: 130, altura: 56, tamanho: 13, par: true },
      ],
    },
  },
  {
    id: 'coroa',
    nome: 'Coroa',
    categoria: 'temas',
    palavras: /\b(coroa|rei|rainha|princesa|principe)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 74,
      barrigaMm: 0,
      diametroBaseMm: 88,
      enfeites: [
        ...coroaDe(10, 30, 0.85),
        filete(8, 13),
        filete(92, 7),
        ...Array.from(
          { length: 10 },
          (_, i): E => ({
            ...bola(0, 48, 14, 1.2, 4),
            angulo: ((36 * i + 180) % 360) - 180,
          }),
        ),
      ],
    },
  },
  {
    id: 'folhagem',
    nome: 'Folhagem',
    categoria: 'temas',
    palavras: /\b(folhas?|folhagem|tropical|selva)\b/,
    vaso: {
      ...SERENO,
      enfeites: Array.from({ length: 10 }, (_, i) => i).flatMap((i): E[] => [
        {
          peca: 'folha',
          angulo: ((36 * i + 180) % 360) - 180,
          altura: 32,
          tamanho: 24,
          proporcao: 2,
          relevo: 1.8,
        },
        {
          peca: 'folha',
          angulo: ((36 * i + 198) % 360) - 180,
          altura: 68,
          tamanho: 24,
          proporcao: 2,
          relevo: 1.8,
        },
      ]),
    },
  },
  {
    id: 'coracoes',
    nome: 'Corações',
    categoria: 'temas',
    palavras: /\bcoracoes\b/,
    vaso: {
      ...SERENO,
      enfeites: Array.from({ length: 8 }, (_, i) => i).flatMap((i): E[] => [
        { peca: 'coracao', angulo: ((45 * i + 180) % 360) - 180, altura: 70, tamanho: 20 },
        { peca: 'coracao', angulo: ((45 * i + 202) % 360) - 180, altura: 32, tamanho: 26 },
      ]),
    },
  },
  {
    id: 'caveirinha',
    nome: 'Caveirinha mexicana',
    categoria: 'festas',
    palavras: /\b(caveir\w+|mexican\w+|catrina)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 104,
      diametroBaseMm: 70,
      barrigaMm: 13,
      enfeites: [
        { peca: 'chakra', angulo: 22, altura: 58, tamanho: 32, relevo: 2, par: true },
        { peca: 'coracao', altura: 44, tamanho: 13, girar: 180, relevo: 2 },
        { peca: 'arco', altura: 27, tamanho: 48, proporcao: 0.5, relevo: 1.8 },
        ...[
          [0, 22],
          [9, 23],
          [18, 27],
        ].map(
          ([angulo = 0, altura = 0]): E => ({
            peca: 'retangulo',
            angulo,
            altura,
            tamanho: 2.8,
            proporcao: 4.4,
            relevo: 3,
            par: true,
          }),
        ),
        { peca: 'lotus', altura: 84, tamanho: 36, relevo: 1.8 },
        { peca: 'gota', angulo: 52, altura: 36, tamanho: 12, girar: 20, par: true },
        { peca: 'estrela', angulo: 48, altura: 80, tamanho: 10, par: true },
      ],
    },
  },
  {
    id: 'dia-das-maes',
    nome: 'Dia das Mães',
    categoria: 'festas',
    palavras: /\b(dia das maes|mae|mamae)\b/,
    vaso: {
      ...SERENO,
      enfeites: [
        { peca: 'coracao', altura: 52, tamanho: 60, relevo: 2 },
        ...[52, 84, 116, 148].flatMap((angulo): E[] => [
          { peca: 'coracao', angulo, altura: 68, tamanho: 14, par: true },
          { peca: 'coracao', angulo: angulo + 14, altura: 34, tamanho: 18, par: true },
        ]),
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

/** Peças moldadas inteiras: cada uma com proporção, movimento e pele próprios. */
const livre = (
  id: string,
  nome: string,
  palavras: RegExp,
  forma: NonNullable<z.input<typeof esquemaVaso>['forma']>,
  extra: z.input<typeof esquemaVaso>,
): Rascunho => ({
  id,
  nome,
  categoria: 'livres',
  palavras,
  vaso: { ...CORPO, paredeMm: 4, ...extra, forma },
});
const LIVRES: Rascunho[] = [
  livre(
    'chama',
    'Chama',
    /\b(chamas?|fogo|labaredas?)\b/,
    { tipo: 'chama', forca: 1, sorteio: 1 },
    { alturaMm: 122 },
  ),
  livre(
    'petala-aberta',
    'Flor aberta',
    /\b(petalas?|flor aberta)\b/,
    { tipo: 'petalas', forca: 1, sorteio: 1 },
    { alturaMm: 112, diametroTopoMm: 124, diametroBaseMm: 74 },
  ),
  livre(
    'pedra-bruta',
    'Pedra lapidada',
    /\b(pedra|diamante|lapidad[ao]|low poly)\b/,
    { tipo: 'pedra', forca: 0.6, sorteio: 4 },
    { barrigaMm: 5, alturaMm: 104, diametroTopoMm: 104, diametroBaseMm: 78 },
  ),
  livre(
    'dancarino',
    'Dançarino',
    /\b(danc\w*|curv[ao] em s)\b/,
    { tipo: 'curva', forca: 1, sorteio: 1 },
    { alturaMm: 138, diametroTopoMm: 92, barrigaMm: 4 },
  ),
  livre(
    'vestido',
    'Vestido',
    /\b(vestido|saia|drapead[ao]|tecido)\b/,
    { tipo: 'tecido', forca: 1, sorteio: 3 },
    { alturaMm: 124, diametroTopoMm: 126, diametroBaseMm: 74, barrigaMm: -4 },
  ),
  livre(
    'caracol',
    'Caracol',
    /\b(caracol|concha|espiral)\b/,
    { tipo: 'caracol', forca: 1, sorteio: 9 },
    { alturaMm: 96, diametroTopoMm: 112, barrigaMm: 12 },
  ),
  livre(
    'torre-de-pisa',
    'Torre torta',
    /\b(torre|tort[ao]|inclinad[ao])\b/,
    { tipo: 'inclinada', forca: 0.95, sorteio: 1 },
    { alturaMm: 140, diametroTopoMm: 90, diametroBaseMm: 84, barrigaMm: 0, silhueta: 'pagode' },
  ),
  livre(
    'barro-amassado',
    'Barro amassado',
    /\b(amassad[ao]|irregular)\b/,
    { tipo: 'amassada', forca: 0.95, sorteio: 7 },
    { barrigaMm: 7, alturaMm: 100, diametroTopoMm: 116 },
  ),
  livre(
    'sorvete',
    'Sorvete derretido',
    /\b(sorvete|derretid[ao])\b/,
    { tipo: 'derretida', forca: 1.2, sorteio: 5 },
    { alturaMm: 112, diametroTopoMm: 104, barrigaMm: 14 },
  ),
  livre(
    'onda-gigante',
    'Onda gigante',
    /\b(onda gigante|tsunami)\b/,
    { tipo: 'cascata', forca: 0.6, sorteio: 4 },
    {
      barrigaMm: 0,
      alturaMm: 128,
      diametroTopoMm: 118,
      arte: { estilo: 'ondas', semente: 3, profundidadeMm: 0.8 },
    },
  ),
  livre(
    'moranga',
    'Moranga',
    /\b(moranga|abobora|jerimum)\b/,
    { tipo: 'abobora', forca: 1.2, sorteio: 1 },
    { alturaMm: 82, diametroTopoMm: 92, diametroBaseMm: 84, barrigaMm: 23 },
  ),
  livre(
    'coral-vivo',
    'Coral vivo',
    /\b(coral|recife)\b/,
    { tipo: 'amassada', forca: 0.55, sorteio: 12 },
    {
      barrigaMm: 4,
      alturaMm: 116,
      diametroTopoMm: 106,
      diametroBaseMm: 84,
      arte: { estilo: 'coral', semente: 8, profundidadeMm: 0.8 },
    },
  ),
  livre(
    'dragao',
    'Pele de dragão',
    /\b(dragao|escamas?)\b/,
    { tipo: 'curva', forca: 0.8, sorteio: 1 },
    {
      alturaMm: 132,
      diametroTopoMm: 94,
      barrigaMm: 6,
      arte: { estilo: 'escamas', semente: 5, profundidadeMm: 1.4 },
    },
  ),
  livre(
    'turbante',
    'Turbante',
    /\b(turbante|redemoinho)\b/,
    { tipo: 'tecido', forca: 0.8, sorteio: 8 },
    { alturaMm: 90, diametroTopoMm: 98, diametroBaseMm: 84, barrigaMm: 20, torcaoGraus: 60 },
  ),
  livre(
    'coroa-de-fogo',
    'Vulcão',
    /\b(vulcao|lava|erupcao)\b/,
    { tipo: 'chama', forca: 0.8, sorteio: 6 },
    {
      alturaMm: 108,
      diametroTopoMm: 94,
      diametroBaseMm: 112,
      barrigaMm: 0,
      arte: { estilo: 'topografia', semente: 9, profundidadeMm: 0.9 },
    },
  ),
  livre(
    'meteorito',
    'Meteorito',
    /\b(meteor\w*|asteroide|lua cheia)\b/,
    { tipo: 'derretida', forca: 0.5, sorteio: 14 },
    {
      alturaMm: 94,
      diametroTopoMm: 98,
      diametroBaseMm: 88,
      barrigaMm: 11,
      arte: { estilo: 'bolhas', semente: 6, profundidadeMm: 0.8 },
    },
  ),
];

/** Objetos que lembram a casa da vó: poucos enfeites, bem reconhecíveis. */
const NOSTALGIA: Rascunho[] = [
  {
    id: 'xicara-de-cha',
    nome: 'Xícara de chá',
    categoria: 'nostalgia',
    palavras: /\b(xicara|cha da tarde)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 84,
      diametroTopoMm: 122,
      diametroBaseMm: 96,
      barrigaMm: 8,
      enfeites: [
        { peca: 'alca', angulo: 90, altura: 54, tamanho: 19, proporcao: 3.6, relevo: 4.2 },
        filete(93, 3),
      ],
    },
  },
  {
    id: 'bule-da-vovo',
    nome: 'Bule da vovó',
    categoria: 'nostalgia',
    palavras: /\b(bule|chaleira|cafe da vovo)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 104,
      diametroTopoMm: 88,
      diametroBaseMm: 84,
      barrigaMm: 22,
      enfeites: [
        { peca: 'alca', angulo: 90, altura: 56, tamanho: 24, proporcao: 2.6, relevo: 4.6 },
        { peca: 'bico', angulo: -90, altura: 60, tamanho: 34, proporcao: 1.5, relevo: 5.5 },
        filete(92, 3),
      ],
    },
  },
  {
    id: 'manta-de-croche',
    nome: 'Manta de crochê',
    categoria: 'nostalgia',
    palavras: /\b(croche|trico|manta)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 100,
      diametroTopoMm: 112,
      diametroBaseMm: 88,
      barrigaMm: 8,
      arte: { estilo: 'croche', semente: 1, profundidadeMm: 1.8 },
    },
  },
  {
    id: 'azulejo-portugues',
    nome: 'Azulejo português',
    categoria: 'nostalgia',
    palavras: /\b(azulejos?|portugu\w+|ladrilho)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 104,
      diametroTopoMm: 104,
      diametroBaseMm: 98,
      barrigaMm: 0,
      arte: { estilo: 'azulejo', semente: 1, profundidadeMm: 1.4 },
    },
  },
  {
    id: 'cesto-de-feira',
    nome: 'Cesto de feira',
    categoria: 'nostalgia',
    palavras: /\b(cest[ao]s?|vime|feira)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 88,
      diametroTopoMm: 116,
      diametroBaseMm: 106,
      barrigaMm: 0,
      arte: { estilo: 'trancado', semente: 1, escala: 0.8, profundidadeMm: 1.4 },
      enfeites: [
        { peca: 'alca', angulo: 90, altura: 62, tamanho: 17, proporcao: 3.4, relevo: 4, par: true },
      ],
    },
  },
  {
    id: 'jarro-antigo',
    nome: 'Jarro antigo',
    categoria: 'nostalgia',
    palavras: /\b(jarro|anfora|grego|antig[ao])\b/,
    vaso: {
      ...CORPO,
      alturaMm: 132,
      diametroTopoMm: 88,
      diametroBaseMm: 78,
      barrigaMm: 16,
      enfeites: [
        { peca: 'alca', angulo: 90, altura: 62, tamanho: 22, proporcao: 3.2, relevo: 4, par: true },
        filete(90, 4),
        filete(10, 4),
        filete(34, 2.5),
      ],
    },
  },
  {
    id: 'pote-de-barro',
    nome: 'Pote de barro',
    categoria: 'nostalgia',
    palavras: /\b(moringa|pote de barro|filtro de barro)\b/,
    vaso: {
      ...CORPO,
      alturaMm: 112,
      diametroTopoMm: 86,
      diametroBaseMm: 78,
      barrigaMm: 24,
      enfeites: [filete(91, 6), filete(74, 2.5), filete(66, 2.5)],
    },
  },
];

/** Textura em camadas e recortes na volta toda, sem desenho na frente. */
const RECORTES: Rascunho[] = [
  {
    id: 'babados',
    nome: 'Babados',
    categoria: 'recortes',
    palavras: /\b(babados?|camadas)\b/,
    vaso: {
      ...CORPO,
      paredeMm: 3,
      alturaMm: 112,
      diametroTopoMm: 112,
      diametroBaseMm: 84,
      barrigaMm: 6,
      arte: { estilo: 'babados', semente: 1, escala: 1, profundidadeMm: 3 },
    },
  },
  {
    id: 'cortadinho',
    nome: 'Cortadinho',
    categoria: 'recortes',
    palavras: /\b(cortad\w+|recort\w+)\b/,
    vaso: {
      ...CORPO,
      paredeMm: 3,
      alturaMm: 104,
      diametroTopoMm: 104,
      diametroBaseMm: 88,
      barrigaMm: 9,
      arte: { estilo: 'cortes', semente: 1, escala: 1, profundidadeMm: 2.6 },
    },
  },
  {
    id: 'lapidado',
    nome: 'Cristal lapidado',
    categoria: 'recortes',
    palavras: /\b(cristal lapidado|losangos?)\b/,
    vaso: {
      ...CORPO,
      paredeMm: 3,
      alturaMm: 100,
      diametroTopoMm: 114,
      diametroBaseMm: 84,
      barrigaMm: 4,
      arte: { estilo: 'losangos', semente: 1, escala: 1, profundidadeMm: 2.8 },
    },
  },
  {
    id: 'ziguezague',
    nome: 'Zigue-zague',
    categoria: 'recortes',
    palavras: /\b(zigue ?zague|chevron)\b/,
    vaso: {
      ...CORPO,
      paredeMm: 3,
      alturaMm: 118,
      diametroTopoMm: 96,
      diametroBaseMm: 84,
      barrigaMm: 6,
      arte: { estilo: 'ziguezague', semente: 1, escala: 1, profundidadeMm: 2 },
    },
  },
  {
    id: 'origami',
    nome: 'Origami',
    categoria: 'recortes',
    palavras: /\b(origami|dobradura)\b/,
    vaso: {
      ...CORPO,
      paredeMm: 3,
      alturaMm: 112,
      diametroTopoMm: 108,
      diametroBaseMm: 90,
      barrigaMm: 0,
      arte: { estilo: 'dobradura', semente: 1, escala: 1, profundidadeMm: 3 },
    },
  },
  {
    id: 'leques',
    nome: 'Leques',
    categoria: 'recortes',
    palavras: /\b(leques?|art deco)\b/,
    vaso: {
      ...CORPO,
      paredeMm: 3,
      alturaMm: 114,
      diametroTopoMm: 102,
      diametroBaseMm: 88,
      barrigaMm: 5,
      arte: { estilo: 'leques', semente: 1, escala: 1, profundidadeMm: 1.8 },
    },
  },
  {
    id: 'alcachofra',
    nome: 'Alcachofra',
    categoria: 'recortes',
    palavras: /\b(alcachofra|pinha)\b/,
    vaso: {
      ...CORPO,
      paredeMm: 3,
      alturaMm: 96,
      diametroTopoMm: 92,
      diametroBaseMm: 84,
      barrigaMm: 20,
      arte: { estilo: 'escamas', semente: 1, escala: 1.6, profundidadeMm: 2.4 },
    },
  },
  {
    id: 'cortadinho-girando',
    nome: 'Redemoinho cortado',
    categoria: 'recortes',
    palavras: /\b(girando)\b/,
    vaso: {
      ...CORPO,
      paredeMm: 3,
      alturaMm: 110,
      diametroTopoMm: 112,
      diametroBaseMm: 86,
      barrigaMm: 5,
      arte: { estilo: 'cortes', semente: 1, escala: 1.3, profundidadeMm: 2.4, inclinacao: 0.22 },
    },
  },
];

export const MODELOS: Modelo[] = [...RECORTES, ...LIVRES, ...NOSTALGIA, ...RASCUNHOS].map((m) => ({
  ...m,
  vaso: esquemaVaso.parse(m.vaso),
}));

const ehFigura = (v: Vaso) => v.enfeites.length > 0 || v.corpo !== 'nenhum';

/** Nome e logo dividem a altura quando os dois existem, para um não cobrir o outro. */
function arrumar(v: Vaso): Vaso {
  const angulo = v.enfeites.length > 0 ? 180 : 0; // com carinha na frente, a marca vai para trás
  const juntos = v.nome.texto.trim() !== '' && v.logo !== null;
  return {
    ...v,
    nome: { ...v.nome, angulo, altura: juntos ? 26 : 50 },
    logo: v.logo && {
      ...v.logo,
      angulo,
      altura: juntos ? 68 : 50,
      tamanho: juntos ? 36 : v.logo.tamanho,
    },
  };
}

/** Figuras que combinam com a descrição (minúscula e sem acento), da mais à menos parecida. */
export const figurasPara = (descricao: string) =>
  MODELOS.filter((m) => ehFigura(m.vaso) && m.palavras.test(descricao));

/** Troca o desenho, mantendo o que a pessoa já personalizou. */
export const aplicarModelo = (m: Modelo, atual: Vaso): Vaso =>
  arrumar({
    ...m.vaso,
    nome: atual.nome,
    logo: atual.logo,
    fotos: atual.fotos,
    ambiente: atual.ambiente,
  });

export function comNome(v: Vaso, texto: string): Vaso {
  const limpo = [...texto.normalize('NFC')]
    .filter((c) => /[\p{Script=Latin}\d &!?.,'♥-]/u.test(c))
    .slice(0, LIMITE_NOME)
    .join('');
  const novo = { ...v, nome: { ...v.nome, texto: limpo } };
  return !v.nome.texto.trim() === !limpo.trim() ? novo : arrumar(novo);
}

export const simboloDe = (v: Vaso) => v.enfeites.find((e) => ehSimbolo(e.peca))?.peca;

/**
 * O que aparece na galeria. Vaso com símbolo carimbado na frente fica de fora: ele ainda sai
 * quando a pessoa pede pelo nome, e os símbolos continuam no Estúdio.
 */
export const MODELOS_DA_GALERIA = MODELOS.filter((m) => !simboloDe(m.vaso));

/** Põe um símbolo no vaso: na frente, ou atrás quando já há uma carinha. */
export function comSimbolo(v: Vaso, peca: Simbolo | null): Vaso {
  const resto = v.enfeites.filter((e) => !ehSimbolo(e.peca));
  if (!peca) return arrumar({ ...v, enfeites: resto });
  const angulo = resto.length > 0 ? 180 : 0;
  const enfeite = esquemaEnfeite.parse({ peca, angulo, altura: 52, tamanho: 50, relevo: 2.4 });
  return arrumar({ ...v, enfeites: [...resto, enfeite] });
}

export function comLogo(v: Vaso, contornos: number[][] | null): Vaso {
  const logo = contornos && esquemaLogo.parse({ ...v.logo, contornos });
  return !v.logo === !logo ? { ...v, logo } : arrumar({ ...v, logo });
}

/** Qual modelo pronto está em uso, sem contar o que foi personalizado. */
export function modeloDe(v: Vaso): Modelo | undefined {
  const chave = ({ nome: _n, logo: _l, fotos: _f, ambiente: _a, ...resto }: Vaso) =>
    JSON.stringify(resto);
  const atual = chave(v);
  return MODELOS.find((m) => chave(m.vaso) === atual);
}
