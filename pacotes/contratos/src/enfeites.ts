import { z } from 'zod';

/** Contorno do vaso visto de cima. */
export const FORMATOS = {
  redondo: 'Redondo',
  quadrado: 'Quadrado',
  hexagonal: 'Hexagonal',
  flor: 'Flor',
  estrela: 'Estrela',
  coracao: 'Coração',
  triangular: 'Triangular',
  trevo: 'Trevo',
  nuvem: 'Nuvem',
  gota: 'Gota',
  sol: 'Sol',
} as const;
export type Formato = keyof typeof FORMATOS;

/** Contorno do vaso visto de lado. */
export const SILHUETAS = {
  simples: 'Lisa',
  gomos: 'Bolas empilhadas',
  ondulada: 'Ondulada',
  pagode: 'Telhadinhos',
} as const;
export type Silhueta = keyof typeof SILHUETAS;

/** Símbolos espirituais, de várias tradições. */
export const ESPIRITUAIS = {
  lotus: 'Flor de lótus',
  mandala: 'Mandala',
  chakra: 'Chakra',
  om: 'Om',
  yin_yang: 'Yin-yang',
  roda_do_dharma: 'Roda do Dharma',
  hamsa: 'Hamsá',
  olho_grego: 'Olho grego',
  terceiro_olho: 'Terceiro olho',
  lua: 'Lua',
  sol: 'Sol',
  lua_estrela: 'Lua e estrela',
  flor_da_vida: 'Flor da vida',
  arvore_da_vida: 'Árvore da vida',
  cruz: 'Cruz',
  pomba: 'Pomba da paz',
  nossa_senhora: 'Nossa Senhora',
  sagrado_coracao: 'Sagrado Coração',
  terco: 'Terço',
  peixe: 'Peixe cristão',
  asas: 'Asas de anjo',
  hexagrama: 'Estrela de Davi',
  pentagrama: 'Pentagrama',
  triquetra: 'Triquetra',
  ankh: 'Ankh',
  buzio: 'Búzio',
  arco_e_flecha: 'Arco e flecha',
  machado_duplo: 'Machado duplo',
  vela: 'Vela',
  cajado: 'Cajado de Oxalá',
  abebe: 'Espelho das águas',
  espada: 'Espada de Ogum',
  raio: 'Raio de Iansã',
  folhas: 'Folhas sagradas',
  ondas: 'Ondas do mar',
  cristal: 'Cristais',
  olho_de_horus: 'Olho de Hórus',
  serpente: 'Serpente do infinito',
  espiral_tripla: 'Espiral tripla',
  runa_protecao: 'Runa da proteção',
  runa_fartura: 'Runa da fartura',
  runa_alegria: 'Runa da alegria',
  runa_uniao: 'Runa da união',
  chakra_raiz: 'Chakra raiz',
  chakra_sacral: 'Chakra sacral',
  chakra_plexo: 'Chakra do plexo solar',
  chakra_coracao: 'Chakra do coração',
  chakra_garganta: 'Chakra da garganta',
  chakra_testa: 'Chakra da testa',
  chakra_coroa: 'Chakra da coroa',
} as const;
export const SIGNOS = {
  aries: 'Áries',
  touro: 'Touro',
  gemeos: 'Gêmeos',
  cancer: 'Câncer',
  leao: 'Leão',
  virgem: 'Virgem',
  libra: 'Libra',
  escorpiao: 'Escorpião',
  sagitario: 'Sagitário',
  capricornio: 'Capricórnio',
  aquario: 'Aquário',
  peixes: 'Peixes',
} as const;
export type Signo = keyof typeof SIGNOS;
/** Para presente e para o balcão de quem tem um negócio. */
export const PAIXOES = {
  patinha: 'Patinha',
  xicara: 'Cafezinho',
  nota_musical: 'Música',
  livro: 'Livro',
  infinito: 'Infinito',
  borboleta: 'Borboleta',
  batimento: 'Saúde',
  dente: 'Dentinho',
  rosa: 'Rosa',
  passarinho: 'Passarinho',
  casinha: 'Casinha',
} as const;
/** Desenhos prontos. Vão em relevo em qualquer vaso. */
export const SIMBOLOS = { ...ESPIRITUAIS, ...SIGNOS, ...PAIXOES } as const;
export type Simbolo = keyof typeof SIMBOLOS;
export const ehSimbolo = (peca: string): peca is Simbolo => Object.hasOwn(SIMBOLOS, peca);

/** Peças que o núcleo sabe desenhar sobre o vaso. Figuras são combinações destas peças. */
export const PECAS = {
  bola: 'Bolinha',
  circulo: 'Círculo',
  triangulo: 'Triângulo',
  retangulo: 'Traço',
  coracao: 'Coração',
  estrela: 'Estrela',
  folha: 'Folha',
  gota: 'Gota',
  arco: 'Sorriso',
  laco: 'Lacinho',
  faixa: 'Faixa',
  faixa_fofa: 'Faixa fofa',
  orelha_pontuda: 'Orelha pontuda',
  orelha_redonda: 'Orelha redonda',
  orelha_longa: 'Orelha comprida',
  galhada: 'Chifre de rena',
  aureola: 'Auréola',
  alca: 'Asa de xícara',
  bico: 'Bico de bule',
  ...SIMBOLOS,
} as const;
export type Peca = keyof typeof PECAS;
/** Nascem da borda para cima; a altura não se aplica. */
export const PECAS_DA_BORDA: readonly Peca[] = [
  'orelha_pontuda',
  'orelha_redonda',
  'orelha_longa',
  'galhada',
  'aureola',
];

const chaves = <T extends object>(o: T) => Object.keys(o) as [keyof T & string];
const faixa = (min: number, max: number, padrao: number) =>
  z.number().min(min).max(max).default(padrao);

/**
 * Tamanhos em porcentagem, para o desenho acompanhar o vaso quando ele cresce.
 * Ângulo 0 é a frente; positivo vai para a direita de quem olha.
 */
export const esquemaEnfeite = z.strictObject({
  peca: z.enum(chaves(PECAS)),
  angulo: faixa(-180, 180, 0),
  /** Centro da peça, em % da altura do vaso. Abaixo de 0 fica no peito, quando há corpo. */
  altura: faixa(-60, 100, 50),
  /** Largura, em % da largura média do vaso. Nas faixas, é a altura da faixa. */
  tamanho: faixa(1, 100, 15),
  /** Altura dividida pela largura. */
  proporcao: faixa(0.05, 5, 1),
  girar: faixa(-180, 180, 0),
  /** Quanto a peça salta para fora, em % da largura média. */
  relevo: faixa(0.5, 25, 1.5),
  /** Repete espelhado do outro lado. */
  par: z.boolean().default(false),
});
export type Enfeite = z.infer<typeof esquemaEnfeite>;

export const LIMITE_ENFEITES = 40;
export const LIMITE_NOME = 18;

/** Estilos de letra do nome gravado. */
export const LETRAS = {
  cursiva: 'Cursiva',
  elegante: 'Elegante',
  mistica: 'Mística',
  redonda: 'Redonda',
} as const;

export const esquemaNome = z.strictObject({
  texto: z
    .string()
    .max(LIMITE_NOME, `Use até ${LIMITE_NOME} letras`)
    .regex(/^[\p{Script=Latin}\d &!?.,'♥-]*$/u, 'Use só letras, números e ♥')
    .default(''),
  angulo: faixa(-180, 180, 0),
  altura: faixa(5, 95, 50),
  /** Altura das letras, em % da largura média. */
  tamanho: faixa(6, 50, 28),
  letra: z.enum(chaves(LETRAS)).default('cursiva'),
});

/** Silhueta: cada contorno é x,y,x,y… de 0 a 1000, com y para cima. Furos usam par-ímpar. */
export const esquemaLogo = z.strictObject({
  contornos: z
    .array(z.array(z.number().int().min(0).max(1000)).min(6).max(1200))
    .min(1)
    .max(80)
    .refine((c) => c.every((x) => x.length % 2 === 0), 'Desenho incompleto')
    .refine((c) => c.reduce((n, x) => n + x.length, 0) <= 6000, 'Desenho detalhado demais'),
  angulo: faixa(-180, 180, 0),
  altura: faixa(5, 95, 50),
  tamanho: faixa(10, 100, 40),
});
export type Logo = z.infer<typeof esquemaLogo>;

/** Só para mostrar o vaso em uso: a planta não é impressa nem vendida. */
export const PLANTAS = {
  suculenta: 'Suculenta',
  margaridas: 'Margaridas',
  tulipas: 'Tulipas',
  lavanda: 'Lavanda',
  cacto: 'Cactos',
  rosinhas: 'Rosinhas',
  folhagem: 'Folhagem',
  espada: 'Espada-de-são-jorge',
} as const;

/** Corpo embaixo do vaso: o vaso vira a cabeça da figura. */
export const CORPOS = {
  nenhum: 'Só o vaso',
  bichinho: 'Bichinho sentado, rabo comprido',
  bichinho_pompom: 'Bichinho sentado, rabo de pompom',
  sentado: 'Bonequinho sentado',
  perna_dobrada: 'Bonequinho de perna dobrada',
  meditando: 'Meditando, pernas cruzadas',
  anjinho: 'Anjinho sentado, com asas',
} as const;
export type Corpo = keyof typeof CORPOS;
export const esquemaCorpo = z.enum(chaves(CORPOS)).default('nenhum');

/** Foto em tons de cinza: um byte por ponto, linha a linha, de cima para baixo. */
export const LADO_FOTO = 96;
export const LIMITE_FOTOS = 3;
export const MOLDURAS = {
  redonda: 'Redonda',
  quadrada: 'Quadrada',
  coracao: 'Coração',
  sem: 'Sem moldura',
} as const;
export type Moldura = keyof typeof MOLDURAS;
export const esquemaFoto = z
  .strictObject({
    colunas: z.number().int().min(8).max(LADO_FOTO),
    linhas: z.number().int().min(8).max(LADO_FOTO),
    /** Base64 dos tons. 0 fica fundo, 255 fica alto. */
    tons: z
      .string()
      .max(12_288)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Foto inválida'),
    moldura: z.enum(chaves(MOLDURAS)).default('redonda'),
    angulo: faixa(-180, 180, 0),
    altura: faixa(0, 100, 50),
    tamanho: faixa(10, 150, 60),
    girar: faixa(-180, 180, 0),
  })
  .refine(
    (f) => (f.tons.length * 3) / 4 - (f.tons.match(/=/g)?.length ?? 0) === f.colunas * f.linhas,
    {
      message: 'Foto incompleta',
    },
  );
export type Foto = z.infer<typeof esquemaFoto>;

export const esquemaSilhueta = z.enum(chaves(SILHUETAS)).default('simples');
/** Molda o vaso inteiro, parede e boca juntas, para fugir do vaso certinho. */
export const FORMAS = {
  certinha: 'Certinha',
  curva: 'Curva em S',
  inclinada: 'Inclinada',
  amassada: 'Barro amassado',
  pedra: 'Pedra lapidada',
  tecido: 'Tecido drapeado',
  caracol: 'Caracol',
  chama: 'Chama',
  derretida: 'Derretida',
  cascata: 'Boca em cascata',
  abobora: 'Abóbora',
  petalas: 'Pétalas',
} as const;
export type Forma = keyof typeof FORMAS;
export const esquemaForma = z
  .strictObject({
    tipo: z.enum(chaves(FORMAS)).default('certinha'),
    forca: faixa(0.3, 1.5, 1),
    /** Outro número, outra peça: muda onde ficam as dobras e as quinas. */
    sorteio: z.number().int().min(0).max(9999).default(1),
  })
  .prefault({});

export const esquemaFormato = z.enum(chaves(FORMATOS)).default('redondo');
