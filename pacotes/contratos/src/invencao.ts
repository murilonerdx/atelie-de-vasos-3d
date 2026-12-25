// Inventor de artes: combina forma, desenho e cor, e ramifica cada resultado em outros.
// Tudo sai de uma semente, então a mesma escolha sempre dá o mesmo vaso.
import {
  ESTILOS_ARTE,
  type EstiloArte,
  MISTURAS,
  type Mistura,
  type Sorteio,
  sorteio,
} from './arte.ts';
import type { CorDisponivel } from './configuracao.ts';
import {
  type Enfeite,
  esquemaEnfeite,
  FORMAS,
  FORMATOS,
  type Forma,
  type Formato,
  SILHUETAS,
  type Silhueta,
} from './enfeites.ts';
import { aplicarModelo, MODELOS } from './modelos.ts';
import { esquemaVaso, limitarVaso, PAREDE_FORMA_LIVRE_MM, type Vaso } from './vaso.ts';

interface Estetica {
  nome: string;
  ajuda: string;
  artes: EstiloArte[];
  formatos: Formato[];
  silhuetas: Silhueta[];
  /** Nomes de cor, da mais à menos preferida. Usa a primeira que o ateliê tiver. */
  cores: string[];
  lugares: string[];
  /** Chance de misturar dois desenhos e de virar bichinho. */
  mistura: number;
  bicho: number;
}

export const ESTETICAS = {
  abissal: {
    nome: 'Fundo do mar',
    ajuda: 'Corais, bolhas e escamas',
    artes: ['coral', 'bolhas', 'ondas', 'escamas', 'redemoinhos'],
    formatos: ['redondo', 'redondo', 'nuvem'],
    silhuetas: ['simples', 'ondulada', 'gomos'],
    cores: ['Azul-petróleo', 'Abismo', 'Verde-água', 'Coral', 'Madrepérola'],
    lugares: ['das Marés', 'do Abismo', 'da Lagoa', 'de Iemanjá', 'do Naufrágio'],
    mistura: 0.5,
    bicho: 0,
  },
  floresta: {
    nome: 'Floresta encantada',
    ajuda: 'Ramos, cogumelos e borboletas',
    artes: ['ramos', 'cogumelos', 'borboletas', 'flores', 'penas'],
    formatos: ['redondo', 'redondo', 'trevo', 'flor'],
    silhuetas: ['simples', 'gomos'],
    cores: ['Verde-floresta', 'Verde-musgo', 'Terracota', 'Mostarda', 'Musgo e ouro'],
    lugares: ['da Clareira', 'dos Duendes', 'do Bosque', 'da Neblina', 'do Jardim Secreto'],
    mistura: 0.45,
    bicho: 0.12,
  },
  futurista: {
    nome: 'Futurista',
    ajuda: 'Placas, blocos e linhas de circuito',
    artes: [
      'dobradura',
      'losangos',
      'labirinto',
      'quadradinhos',
      'colmeia',
      'cristais',
      'topografia',
    ],
    formatos: ['hexagonal', 'quadrado', 'triangular', 'redondo'],
    silhuetas: ['simples', 'pagode'],
    cores: ['Grafite', 'Prata', 'Roxo elétrico', 'Verde-neon', 'Aurora'],
    lugares: ['de Neon', 'do Satélite', 'da Colônia', 'do Robô', 'de Titânio'],
    mistura: 0.65,
    bicho: 0.08,
  },
  gotico: {
    nome: 'Gótico',
    ajuda: 'Vitrais, luas e cristais escuros',
    artes: ['vitral', 'cristais', 'ceu', 'ramos', 'penas'],
    formatos: ['hexagonal', 'estrela', 'redondo', 'triangular'],
    silhuetas: ['simples', 'pagode', 'gomos'],
    cores: ['Preto', 'Vinho', 'Roxo profundo', 'Grafite', 'Mármore negro'],
    lugares: ['da Meia-Noite', 'da Catedral', 'dos Corvos', 'da Cripta', 'da Lua Nova'],
    mistura: 0.5,
    bicho: 0,
  },
  zen: {
    nome: 'Japão zen',
    ajuda: 'Ondas, areia e pedras',
    artes: ['leques', 'cortes', 'ondas', 'areia', 'topografia', 'escamas', 'colmeia'],
    formatos: ['redondo', 'redondo', 'flor'],
    silhuetas: ['simples', 'ondulada'],
    cores: ['Areia', 'Branco', 'Índigo', 'Verde-chá', 'Mármore branco'],
    lugares: ['de Quioto', 'do Templo', 'do Monte', 'da Cerejeira', 'do Silêncio'],
    mistura: 0.35,
    bicho: 0,
  },
  mistico: {
    nome: 'Místico',
    ajuda: 'Lua, astros e símbolos sagrados',
    artes: ['ceu', 'constelacao', 'redemoinhos', 'flores', 'vitral'],
    formatos: ['redondo', 'redondo', 'estrela', 'sol'],
    silhuetas: ['simples', 'gomos', 'ondulada'],
    cores: ['Lavanda', 'Dourado', 'Índigo', 'Galáxia', 'Ametista'],
    lugares: ['do Oráculo', 'das Estrelas', 'da Lua Cheia', 'do Portal', 'dos Astros'],
    mistura: 0.35,
    bicho: 0,
  },
  alienigena: {
    nome: 'Alienígena',
    ajuda: 'Formas estranhas e orgânicas',
    artes: ['coral', 'bolhas', 'topografia', 'labirinto', 'escamas', 'redemoinhos'],
    formatos: ['nuvem', 'trevo', 'triangular', 'gota', 'estrela'],
    silhuetas: ['gomos', 'ondulada', 'pagode'],
    cores: ['Verde-neon', 'Roxo elétrico', 'Aurora', 'Turquesa', 'Lava'],
    lugares: ['de Marte', 'do Casulo', 'da Nebulosa', 'do Enxame', 'de Saturno'],
    mistura: 0.7,
    bicho: 0,
  },
  retro: {
    nome: 'Anos 70',
    ajuda: 'Curvas, flores e muita cor',
    artes: [
      'ziguezague',
      'leques',
      'babados',
      'labirinto',
      'flores',
      'bolhas',
      'areia',
      'topografia',
    ],
    formatos: ['redondo', 'flor', 'sol', 'nuvem'],
    silhuetas: ['gomos', 'ondulada', 'simples'],
    cores: ['Laranja queimado', 'Mostarda', 'Pôr do sol', 'Verde-abacate', 'Rosa-chiclete'],
    lugares: ['da Discoteca', 'do Verão', 'da Vitrola', 'do Festival', 'da Kombi'],
    mistura: 0.5,
    bicho: 0,
  },
  fofo: {
    nome: 'Fofo',
    ajuda: 'Bichinhos, patinhas e corações',
    artes: ['patinhas', 'flores', 'borboletas', 'cogumelos', 'bolhas', 'ceu'],
    formatos: ['redondo', 'coracao', 'nuvem', 'flor'],
    silhuetas: ['simples', 'gomos'],
    cores: ['Rosa-chá', 'Lilás', 'Azul-bebê', 'Amarelo-manteiga', 'Algodão-doce'],
    lugares: ['do Abraço', 'da Soneca', 'do Marshmallow', 'das Nuvens', 'do Colo'],
    mistura: 0.25,
    bicho: 0.5,
  },
  artesanal: {
    nome: 'Artesanal',
    ajuda: 'Trançados, pedras e barro',
    artes: ['trancado', 'croche', 'azulejo', 'mosaico', 'penas', 'areia', 'colmeia'],
    formatos: ['redondo', 'redondo', 'quadrado'],
    silhuetas: ['simples', 'gomos', 'pagode'],
    cores: ['Terracota', 'Areia', 'Barro escuro', 'Madeira', 'Mostarda'],
    lugares: ['do Sertão', 'da Feira', 'do Quintal', 'da Aldeia', 'do Oleiro'],
    mistura: 0.55,
    bicho: 0.05,
  },
} as const satisfies Record<string, Estetica>;
export type NomeEstetica = keyof typeof ESTETICAS;
const CHAVES = Object.keys(ESTETICAS) as NomeEstetica[];

const PALAVRA: Record<EstiloArte, string> = {
  ramos: 'Trepadeira',
  flores: 'Florada',
  coral: 'Coral',
  mosaico: 'Pedra',
  vitral: 'Vitral',
  cristais: 'Cristal',
  bolhas: 'Espuma',
  ondas: 'Maré',
  escamas: 'Escama',
  labirinto: 'Labirinto',
  trancado: 'Cesto',
  topografia: 'Montanha',
  constelacao: 'Constelação',
  redemoinhos: 'Ventania',
  areia: 'Duna',
  penas: 'Plumagem',
  colmeia: 'Colmeia',
  quadradinhos: 'Mosaico',
  patinhas: 'Patinha',
  ceu: 'Céu',
  cogumelos: 'Cogumelo',
  borboletas: 'Revoada',
  croche: 'Crochê',
  azulejo: 'Azulejo',
  babados: 'Babado',
  cortes: 'Recorte',
  losangos: 'Lapidado',
  ziguezague: 'Raio',
  dobradura: 'Dobradura',
  leques: 'Leque',
};

export interface Invencao {
  vaso: Vaso;
  nome: string;
  /** O que mudou em relação ao vaso de onde saiu. */
  mudanca: string;
  /** Cores que combinam, da melhor para a pior. */
  cores: string[];
}

const arredondar = (x: number, passo = 1) => Math.round(x / passo) * passo;

const LIVRES = (Object.keys(FORMAS) as Forma[]).filter((f) => f !== 'certinha');

function novaForma(e: Estetica, a: Sorteio): Partial<Vaso> {
  const alturaMm = arredondar(a.entre(85, 150));
  const diametroTopoMm = arredondar(a.entre(88, 128));
  const livre = a.chance(0.35);
  const formato = livre ? 'redondo' : a.um(e.formatos);
  return {
    alturaMm,
    diametroTopoMm,
    diametroBaseMm: arredondar(diametroTopoMm * a.entre(0.68, 0.9)),
    barrigaMm: arredondar(a.entre(-5, 11)),
    // Vaso redondo não mostra a torção; o desenho já gira sozinho.
    torcaoGraus: formato === 'redondo' ? 0 : arredondar(a.entre(-70, 70), 5),
    formato,
    ...(livre && { paredeMm: PAREDE_FORMA_LIVRE_MM }),
    forma: {
      tipo: livre ? a.um(LIVRES) : 'certinha',
      forca: arredondar(a.entre(0.5, 0.95), 0.05),
      sorteio: a.semente() % 10000,
    },
    silhueta: livre || a.chance(0.4) ? 'simples' : a.um(e.silhuetas),
    textura: { tipo: 'lisa', quantidade: 16, profundidadeMm: 2.5 },
  };
}

function novaArte(e: Estetica, a: Sorteio): NonNullable<Vaso['arte']> {
  const estilo = a.um(e.artes);
  const outros = e.artes.filter((x) => x !== estilo);
  return {
    estilo,
    semente: a.semente(),
    escala: arredondar(a.entre(0.8, 1.45), 0.05),
    profundidadeMm: arredondar(a.entre(1.5, 2.2), 0.1),
    inclinacao: a.chance(0.3) ? arredondar(a.entre(-0.18, 0.18), 0.02) : 0,
    mistura: a.chance(e.mistura)
      ? {
          estilo: a.chance(0.72) ? a.um(outros) : null,
          jeito: a.um(Object.keys(MISTURAS) as Mistura[]),
        }
      : null,
  };
}

const BICHOS = MODELOS.filter((m) => m.categoria === 'inteiros' || m.categoria === 'bichos');

/** Um vaso novo, do nada. Sem estética, sorteia uma. */
export function inventar(estetica: NomeEstetica | null, semente: number): Invencao {
  const a = sorteio(semente);
  const e: Estetica = ESTETICAS[estetica ?? a.um(CHAVES)];
  const arte = novaArte(e, a);
  const lugar = a.um(e.lugares);
  if (a.chance(e.bicho)) {
    const m = a.um(BICHOS);
    const vaso = {
      ...m.vaso,
      torcaoGraus: 0,
      textura: { ...m.vaso.textura, tipo: 'lisa' as const },
      arte: { ...arte, mistura: null, escala: Math.min(arte.escala, 0.9) },
    };
    return { vaso, nome: `${m.nome} ${lugar}`, mudanca: ESTILOS_ARTE[arte.estilo], cores: e.cores };
  }
  const vaso = limitarVaso({ ...esquemaVaso.parse({}), ...novaForma(e, a), arte });
  return { vaso, nome: `${PALAVRA[arte.estilo]} ${lugar}`, mudanca: e.nome, cores: e.cores };
}

type Ramo = (v: Vaso, a: Sorteio) => { vaso: Vaso; mudanca: string } | null;
const diferente = <T extends string>(a: Sorteio, lista: readonly T[], atual: T) =>
  a.um(lista.filter((x) => x !== atual));
const comArte = (v: Vaso, parte: Partial<NonNullable<Vaso['arte']>>): Vaso => ({
  ...v,
  arte: v.arte && { ...v.arte, ...parte },
});
const ESTILOS = Object.keys(ESTILOS_ARTE) as EstiloArte[];

/** Cada ramo muda uma coisa só, para dar para ver de onde veio cada ideia. */
const RAMOS: Ramo[] = [
  (v, a) =>
    v.arte && {
      vaso: comArte(v, { semente: a.semente() }),
      mudanca: 'Mesmo desenho, outro sorteio',
    },
  (v, a) => {
    const estilo = diferente(a, ESTILOS, v.arte?.estilo ?? 'ramos');
    const arte = v.arte
      ? { ...v.arte, estilo }
      : novaArte({ ...ESTETICAS.floresta, artes: [estilo, 'flores'], mistura: 0 }, a);
    const lisa = { ...v.textura, tipo: 'lisa' as const };
    const vaso = { ...v, textura: lisa, torcaoGraus: v.arte ? v.torcaoGraus : 0, arte };
    return { vaso, mudanca: `Agora com ${ESTILOS_ARTE[arte.estilo].toLowerCase()}` };
  },
  (v, a) => {
    if (!v.arte) return null;
    const estilo = diferente(a, ESTILOS, v.arte.estilo);
    const jeito = diferente(
      a,
      Object.keys(MISTURAS) as Mistura[],
      v.arte.mistura?.jeito ?? 'faixa',
    );
    return {
      vaso: comArte(v, { mistura: { estilo, jeito } }),
      mudanca: `Junta ${ESTILOS_ARTE[estilo].toLowerCase()}: ${MISTURAS[jeito].toLowerCase()}`,
    };
  },
  (v, a) => {
    if (v.corpo !== 'nenhum') return null;
    const formato = diferente(a, Object.keys(FORMATOS) as Formato[], v.formato);
    return {
      vaso: { ...v, formato, torcaoGraus: formato === 'redondo' ? 0 : v.torcaoGraus },
      mudanca: `Visto de cima: ${FORMATOS[formato].toLowerCase()}`,
    };
  },
  (v, a) => {
    if (v.corpo !== 'nenhum') return null;
    const silhueta = diferente(a, Object.keys(SILHUETAS) as Silhueta[], v.silhueta);
    return { vaso: { ...v, silhueta }, mudanca: `Corpo: ${SILHUETAS[silhueta].toLowerCase()}` };
  },
  (v, a) => {
    if (v.corpo !== 'nenhum' || v.formato === 'redondo') return null;
    const torcaoGraus = arredondar(a.entre(40, 130), 5) * (v.torcaoGraus > 0 ? -1 : 1);
    return { vaso: { ...v, torcaoGraus }, mudanca: 'Torcido' };
  },
  (v, a) => {
    if (v.corpo !== 'nenhum') return null;
    const tipo = diferente(a, Object.keys(FORMAS) as Forma[], v.forma.tipo);
    const forma = {
      tipo,
      forca: arredondar(a.entre(0.5, 0.9), 0.05),
      sorteio: a.semente() % 10000,
    };
    return {
      vaso: {
        ...v,
        silhueta: 'simples',
        forma,
        paredeMm: Math.max(v.paredeMm, PAREDE_FORMA_LIVRE_MM),
      },
      mudanca: `Corpo inteiro: ${FORMAS[tipo].toLowerCase()}`,
    };
  },
  (v, a) => {
    if (!v.arte) return null;
    const maior = v.arte.escala < 1.1 ? a.chance(0.7) : a.chance(0.2);
    const escala = Math.min(
      2,
      Math.max(0.5, arredondar(v.arte.escala * (maior ? 1.55 : 0.62), 0.05)),
    );
    return { vaso: comArte(v, { escala }), mudanca: maior ? 'Desenho maior' : 'Desenho miudinho' };
  },
  (v, a) => {
    if (!v.arte) return null;
    const inclinacao = arredondar(a.entre(0.1, 0.28), 0.02) * (v.arte.inclinacao > 0 ? -1 : 1);
    return { vaso: comArte(v, { inclinacao }), mudanca: 'Desenho girando em volta' };
  },
  (v, a) => {
    if (v.corpo !== 'nenhum') return null;
    const alto = v.alturaMm < v.diametroTopoMm * 1.15;
    const alturaMm = v.alturaMm * (alto ? a.entre(1.25, 1.5) : a.entre(0.62, 0.78));
    return { vaso: limitarVaso({ ...v, alturaMm }), mudanca: alto ? 'Mais alto' : 'Baixinho' };
  },
  (v, a) => {
    const m = a.um(BICHOS);
    const vaso = aplicarModelo(m, v);
    const arte = v.arte && { ...v.arte, mistura: null, escala: Math.min(0.9, v.arte.escala) };
    return {
      vaso: { ...vaso, arte, torcaoGraus: 0, textura: { ...vaso.textura, tipo: 'lisa' } },
      mudanca: `Vira ${m.nome.toLowerCase()}`,
    };
  },
  (v, a) => {
    if (v.enfeites.length > 30) return null;
    const peca = a.um(['coracao', 'estrela', 'folha', 'gota', 'bola'] as const);
    const n = a.um([5, 6, 8]);
    const coroa = Array.from(
      { length: n },
      (_, i): Enfeite =>
        esquemaEnfeite.parse({
          peca,
          angulo: arredondar((i * 360) / n - 180),
          altura: 88,
          tamanho: 13,
          relevo: 3,
        }),
    );
    return {
      vaso: { ...v, enfeites: [...v.enfeites, ...coroa] },
      mudanca: 'Colar de enfeites na borda',
    };
  },
];

/** Uma variação do vaso. Sementes seguidas passam por ramos diferentes. */
export function ramificar(base: Vaso, semente: number, cores: string[] = []): Invencao {
  const a = sorteio(semente);
  for (let i = 0; i < RAMOS.length; i++) {
    const r = (RAMOS[(semente + i) % RAMOS.length] as Ramo)(base, a);
    if (r) return { ...r, nome: r.mudanca, cores };
  }
  return { vaso: base, nome: '', mudanca: '', cores };
}
/** Cor da loja que combina com a ideia. `vez` alterna entre as preferidas. */
export function corDaIdeia(preferidas: string[], cores: CorDisponivel[], vez = 0) {
  const queridas = preferidas.flatMap((n) => cores.filter((c) => c.nome === n));
  const lista = queridas.length > 0 ? queridas : cores;
  return lista[vez % Math.max(1, lista.length)];
}
export const QUANTOS_RAMOS = RAMOS.length;
