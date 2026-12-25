// Interpretador de palavras: transforma frases simples em parâmetros, sem IA.
import {
  aplicarModelo,
  comNome,
  esquemaVaso,
  figurasPara,
  limitarVaso,
  type OpcaoVaso,
  type RespostaIA,
  type Vaso,
} from '@atelie/contratos';

const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');

type Medidas = Partial<
  Pick<Vaso, 'alturaMm' | 'diametroTopoMm' | 'diametroBaseMm' | 'paredeMm' | 'fundoMm'>
>;
const ALVOS: [keyof Medidas, string][] = [
  ['alturaMm', 'altura|alto|alta'],
  ['diametroBaseMm', 'base'],
  ['diametroTopoMm', 'borda|boca|largura|largo|larga|diametro|topo'],
  ['paredeMm', 'parede|espessura'],
  ['fundoMm', 'fundo'],
];

/** Medidas escritas pela pessoa, em milímetros. Elas valem mais do que qualquer palpite. */
export function medidasExplicitas(texto: string): Medidas {
  const t = normalizar(texto);
  const achadas: Medidas = {};
  const num = '(\\d+(?:[.,]\\d+)?)\\s*(mm|milimetros?|cm|centimetros?)';
  const valor = (n: string, u: string) =>
    Number(n.replace(',', '.')) * (u.startsWith('c') ? 10 : 1);
  const usados: [number, number][] = [];
  const livre = (i: number, f: number) => !usados.some(([a, b]) => i < b && f > a);
  // Primeiro "10 cm de altura"; depois "altura de 10 cm".
  for (const depois of [true, false])
    for (const [campo, nomes] of ALVOS) {
      if (achadas[campo] !== undefined) continue;
      const re = depois
        ? new RegExp(`${num}\\s*(?:de|na|no)?\\s*(?:${nomes})\\b`, 'g')
        : new RegExp(`\\b(?:${nomes})\\s*(?:de|da|com|:|=)?\\s*(?:borda|boca)?\\s*${num}`, 'g');
      for (const m of t.matchAll(re)) {
        if (!livre(m.index, m.index + m[0].length)) continue;
        usados.push([m.index, m.index + m[0].length]);
        achadas[campo] = valor(m[1] as string, m[2] as string);
        break;
      }
    }
  // "12 x 10 cm": largura por altura.
  const par = /(\d+(?:[.,]\d+)?)\s*(?:mm|cm)?\s*x\s*(\d+(?:[.,]\d+)?)\s*(mm|cm)/.exec(t);
  if (par && achadas.alturaMm === undefined && achadas.diametroTopoMm === undefined) {
    achadas.diametroTopoMm = valor(par[1] as string, par[3] as string);
    achadas.alturaMm = valor(par[2] as string, par[3] as string);
  }
  return achadas;
}

type Mudanca = (v: Vaso, forca: number) => void;
const redondo = (n: number) => Math.round(n);

/** Cada linha: palavras reconhecidas, nome curto e o que muda no vaso. */
const PALAVRAS: { re: RegExp; nome: string; muda: Mudanca }[] = [
  {
    re: /\b(suculentas?|echeverias?)\b/,
    nome: 'para suculenta',
    muda: (v) => Object.assign(v, { alturaMm: 70, diametroTopoMm: 105, diametroBaseMm: 78 }),
  },
  {
    re: /\b(cactos?|mandacaru)\b/,
    nome: 'firme para cacto',
    muda: (v) => Object.assign(v, { alturaMm: 90, diametroTopoMm: 90, diametroBaseMm: 78 }),
  },
  {
    re: /\b(mini|pequen\w+|miudo|bem pequeno)\b/,
    nome: 'pequeno',
    muda: (v) => escalar(v, 0.7),
  },
  { re: /\b(grand\w+|enorme|gigante)\b/, nome: 'grande', muda: (v) => escalar(v, 1.45) },
  {
    re: /\b(alt[oa]s?|altinh[oa]|comprid[oa]|esguio|esguia|torre)\b/,
    nome: 'alto',
    muda: (v) => {
      v.alturaMm = Math.max(140, redondo(v.alturaMm * 1.5));
    },
  },
  {
    re: /\b(baix[oa]s?|baixinh[oa]|rasos?|rasinho|rasa|achatad[oa]|bacia)\b/,
    nome: 'baixo',
    muda: (v) => {
      v.alturaMm = Math.min(70, redondo(v.alturaMm * 0.65));
    },
  },
  {
    re: /\b(larg[oa]s?|larguinh[oa]|bocao|aberto|aberta)\b/,
    nome: 'largo',
    muda: (v) => {
      v.diametroTopoMm = Math.max(120, redondo(v.diametroTopoMm * 1.2));
      v.diametroBaseMm = redondo(v.diametroTopoMm * 0.75);
    },
  },
  {
    re: /\b(estreit[oa]s?|fin[oa]|fininh[oa]|slim)\b/,
    nome: 'estreito',
    muda: (v) => {
      v.diametroTopoMm = Math.min(75, redondo(v.diametroTopoMm * 0.75));
      v.diametroBaseMm = Math.min(60, redondo(v.diametroBaseMm * 0.8));
    },
  },
  {
    re: /\b(ret[oa]s?|cilindr\w+|tubo|minimalista)\b/,
    nome: 'reto',
    muda: (v) => {
      Object.assign(v, { barrigaMm: 0, torcaoGraus: 0 });
      v.diametroBaseMm = v.diametroTopoMm;
    },
  },
  {
    re: /\b(barrigud[oa]|bojud[oa]|redond\w+|gordinh[oa]|bola|esferic[oa]|curv[oa]s?)\b/,
    nome: 'arredondado',
    muda: (v) => {
      v.barrigaMm = 16;
    },
  },
  {
    re: /\b(cintura|acinturad[oa]|ampulheta)\b/,
    nome: 'acinturado',
    muda: (v) => {
      v.barrigaMm = -10;
    },
  },
  {
    re: /\b(conchas?|canelad[oa]s?|caneluras?|colunas?|greg[oa]|romano|estrias?|estriado|frisos?)\b/,
    nome: 'canelado',
    muda: (v) => {
      v.textura = { tipo: 'canelada', quantidade: 20, profundidadeMm: 2 };
    },
  },
  {
    re: /\b(ondas?|ondulad[oa]s?|ondulacoes|mar)\b/,
    nome: 'com ondas',
    muda: (v) => {
      v.textura = { tipo: 'ondas', quantidade: 16, profundidadeMm: 2.5 };
    },
  },
  {
    re: /\b(facetad[oa]s?|facetas?|geometric[oa]s?|diamante|origami|poligon\w+|quinas?|cristal|lapidad[oa]|low poly)\b/,
    nome: 'facetado',
    muda: (v) => {
      v.textura = { tipo: 'facetas', quantidade: 8, profundidadeMm: 0 };
      v.torcaoGraus = Math.sign(v.torcaoGraus) * Math.min(45, Math.abs(v.torcaoGraus));
    },
  },
  {
    re: /\b(lis[oa]s?|lisinh[oa]|simples|sem textura|sem relevo|minimalista)\b/,
    nome: 'liso',
    muda: (v) => {
      v.textura = { tipo: 'lisa', quantidade: 16, profundidadeMm: 0 };
      v.torcaoGraus = 0;
    },
  },
  {
    re: /\b(torcid[oa]s?|torcidinh[oa]|espiral|espiralad[oa]|girad[oa]|redemoinho|torcao|retorcid[oa])\b/,
    nome: 'torcido',
    muda: (v) => {
      v.torcaoGraus = 100;
      if (v.textura.tipo === 'lisa')
        v.textura = { tipo: 'ondas', quantidade: 16, profundidadeMm: 2.5 };
    },
  },
  {
    re: /\b(gross[oa]s?|resistente|reforcad[oa]|robust[oa])\b/,
    nome: 'reforçado',
    muda: (v) => {
      v.paredeMm = 3;
    },
  },
  {
    re: /\b(varanda|jardim|quintal|sol|chuva|la fora|area externa|sacada)\b/,
    nome: 'para área externa',
    muda: (v) => {
      v.ambiente = 'externo';
    },
  },
  {
    re: /\b(cachepo|sem furos?|sem buraco)\b/,
    nome: 'cachepô, sem furo',
    muda: (v) => {
      v.furos.quantidade = 0;
      v.pratinho = false;
    },
  },
  {
    re: /\bsem (o )?(pratinho|prato)\b/,
    nome: 'sem pratinho',
    muda: (v) => {
      v.pratinho = false;
    },
  },
];

/** Contorno visto de cima. */
const CONTORNOS: { re: RegExp; formato: Vaso['formato']; nome: string }[] = [
  { re: /\bquadrad\w+/, formato: 'quadrado', nome: 'quadrado' },
  { re: /\b(hexagon\w+|sextavad[oa]|colmeia)\b/, formato: 'hexagonal', nome: 'hexagonal' },
  { re: /\b((formato|forma) de flor|petalas?|margarida)\b/, formato: 'flor', nome: 'em flor' },
  { re: /\bestrelas?\b/, formato: 'estrela', nome: 'em estrela' },
  { re: /\bcorac(ao|oes)\b/, formato: 'coracao', nome: 'em coração' },
  { re: /\btriangul\w+\b/, formato: 'triangular', nome: 'triangular' },
  { re: /\btrevos?\b/, formato: 'trevo', nome: 'em trevo' },
  { re: /\bnuve(m|ns)\b/, formato: 'nuvem', nome: 'em nuvem' },
  { re: /\b(formato|forma) de gota\b/, formato: 'gota', nome: 'em gota' },
  { re: /\b(formato|forma) de sol\b/, formato: 'sol', nome: 'em sol' },
];
const figuraDe = (t: string) => figurasPara(t)[0];

/** Nome pedido na frase: com aspas vale tudo; sem aspas, só a primeira palavra. */
const NOME_PEDIDO =
  /\b(?:(?:com|coloca|coloque|p[oõ]e|bota)\s+(?:o\s+|um\s+)?nome|escrito|escreva|escreve)\s*(?:d[aeo]\s+)?:?\s*(?:["“']([^"”']{1,40})["”']|(\p{L}[\p{L}\d-]*(?:\s*♥)?))/iu;
export const nomePedido = (texto: string) => {
  const m = NOME_PEDIDO.exec(texto);
  return m ? (m[1] ?? m[2] ?? '') : null;
};

function escalar(v: Vaso, f: number) {
  v.alturaMm = redondo(v.alturaMm * f);
  v.diametroTopoMm = redondo(v.diametroTopoMm * f);
  v.diametroBaseMm = redondo(v.diametroBaseMm * f);
}

const NEGADAS: { re: RegExp; aplicar: (v: Vaso) => void }[] = [
  {
    re: /\b(sem torcao|nao torcid[oa]|sem torcer|nada torcid[oa]|sem espiral)\b/,
    aplicar: (v) => {
      v.torcaoGraus = 0;
    },
  },
  {
    re: /\bsem (ondas?|caneluras?|facetas?|estrias?)\b/,
    aplicar: (v) => {
      v.textura = { tipo: 'lisa', quantidade: 16, profundidadeMm: 0 };
    },
  },
];

const PERSONAGEM =
  /\b(mickey|minnie|pikachu|pokemon|hello kitty|homem.aranha|batman|naruto|goku|baby yoda|grogu|stitch|mario|sonic|barbie|disney|marvel|bob esponja|minions?)\b/;

const EH_VASO =
  /\b(vas\w+|pot\w*|cachepo|plant\w+|flor\w*|mudas?|jardineira|suculentas?|cactos?)\b/;

function interpretar(texto: string) {
  const nomePara = nomePedido(texto);
  // O nome da pessoa não pode ser lido como forma: "com o nome Flor".
  let t = normalizar(texto.replace(NOME_PEDIDO, ' '));
  const figura = figuraDe(t);
  if (figura) t = t.replace(figura.palavras, ' ');
  let v = structuredClone(figura?.vaso ?? esquemaVaso.parse({}));
  const negadas = NEGADAS.filter((n) => n.re.test(t));
  for (const n of negadas) t = t.replace(n.re, ' ');
  const nomes: string[] = figura ? [figura.nome.toLowerCase()] : [];
  for (const { re, formato, nome } of CONTORNOS)
    if (!figura && re.test(t)) {
      v.formato = formato;
      v.textura = { tipo: 'lisa', quantidade: 16, profundidadeMm: 0 };
      v.torcaoGraus = 0;
      nomes.push(nome);
      break;
    }
  // As medidas escritas não podem contar como adjetivo: "10 cm de altura" não é "alto".
  const semMedidas = t.replace(
    /\d+(?:[.,]\d+)?\s*(mm|cm|milimetros?|centimetros?)\s*(de|na|no)?\s*(altura|alto|alta|largura|largo|larga)?/g,
    ' ',
  );
  for (const { re, nome, muda } of PALAVRAS)
    if (re.test(semMedidas)) {
      muda(v, 1);
      nomes.push(nome);
    }
  for (const n of negadas) n.aplicar(v);
  if (nomePara) v = comNome(v, nomePara);
  return {
    vaso: v,
    nomes,
    figura: figura !== undefined,
    reconheceu: nomes.length > 0 || negadas.length > 0 || nomePara !== null,
  };
}

function juntar(nomes: string[]) {
  const s = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes[0];
  return s ? (s[0] as string).toUpperCase() + s.slice(1) : 'Clássico';
}

/** Aplica as medidas escritas e ajusta a base para acompanhar a borda, quando só ela foi dita. */
export function respeitarMedidas(v: Vaso, m: Medidas): Vaso {
  const novo = { ...v, ...m };
  if (m.diametroTopoMm !== undefined && m.diametroBaseMm === undefined)
    novo.diametroBaseMm = redondo((v.diametroBaseMm / v.diametroTopoMm) * m.diametroTopoMm);
  if (m.diametroBaseMm !== undefined && m.diametroTopoMm === undefined)
    novo.diametroTopoMm = redondo((v.diametroTopoMm / v.diametroBaseMm) * m.diametroBaseMm);
  return limitarVaso(novo);
}

export function opcoesPorPalavras(texto: string): RespostaIA {
  const t = normalizar(texto);
  const medidas = medidasExplicitas(texto);
  const { vaso, nomes, figura, reconheceu } = interpretar(texto);
  const temMedida = Object.keys(medidas).length > 0;
  if (!figura && !EH_VASO.test(t) && !(reconheceu && t.split(' ').length <= 4) && !temMedida)
    return {
      opcoes: [],
      observacao:
        'Não entendi como um vaso. Tente algo como "vaso baixo e torcido para suculenta".',
      origem: 'palavras',
    };
  const base = respeitarMedidas(vaso, medidas);
  const nome = juntar(nomes);
  const lisa = base.textura.tipo === 'lisa';
  const reto = /\bret[oa]s?\b/.test(t);
  const variar = (descricao: string, muda: (v: Vaso) => void): OpcaoVaso => {
    const v = structuredClone(base);
    muda(v);
    return { descricao, vaso: respeitarMedidas(v, medidas) };
  };
  if (figura) {
    // A segunda opção é a outra versão da mesma figura: de corpo inteiro ou só o vaso.
    const outra = figurasPara(t).find((m) => m.vaso.corpo !== vaso.corpo);
    return {
      opcoes: [
        { descricao: nome, vaso: base },
        variar(`${nome}, maior`, (v) => escalar(v, 1.25)),
        outra
          ? {
              descricao: outra.nome,
              vaso: respeitarMedidas(aplicarModelo(outra, base), medidas),
            }
          : variar(`${nome}, mais baixinho`, (v) => {
              v.alturaMm = redondo(v.alturaMm * 0.9);
            }),
      ],
      observacao: '',
      origem: 'palavras',
    };
  }
  return {
    opcoes: [
      { descricao: nome, vaso: base },
      variar(`${nome}, com a boca mais aberta`, (v) => {
        v.diametroTopoMm = redondo(v.diametroTopoMm * 1.1);
        v.diametroBaseMm = redondo(v.diametroBaseMm * 0.92);
        if (!lisa) v.textura.quantidade = redondo(v.textura.quantidade * 0.75);
      }),
      variar(`${nome}, ${reto ? 'um pouco mais alto' : 'com o corpo mais cheio'}`, (v) => {
        if (reto) v.alturaMm = redondo(v.alturaMm * 1.12);
        else v.barrigaMm = v.barrigaMm < 0 ? v.barrigaMm - 4 : v.barrigaMm + 7;
        if (!lisa) v.textura.quantidade = redondo(v.textura.quantidade * 1.4);
      }),
    ],
    observacao: PERSONAGEM.test(t)
      ? 'Não copiamos personagens nem marcas. Fiz um vaso com uma forma geral.'
      : reconheceu || temMedida
        ? ''
        : 'Usei um vaso clássico. Diga se quer alto, baixo, torcido ou liso.',
    origem: 'palavras',
  };
}

/** Pedidos de ajuste: muda só o que foi dito. Devolve `null` se não reconhecer nada. */
export function ajustarPorPalavras(texto: string, atual: Vaso): Vaso | null {
  const nome = /\b(sem|tira|tire|remove) (o )?nome\b/.test(normalizar(texto))
    ? ''
    : nomePedido(texto);
  const t = normalizar(texto.replace(NOME_PEDIDO, ' '));
  const figura = figuraDe(t);
  let v = structuredClone(figura ? aplicarModelo(figura, atual) : atual);
  if (nome !== null) v = comNome(v, nome);
  const contorno = CONTORNOS.find((c) => c.re.test(t));
  if (contorno && !figura) v.formato = contorno.formato;
  const antes = JSON.stringify(atual);
  const pouco = /\b(pouc\w+|leve\w*|tiquinho|bocadinho)\b/.test(t);
  const f = pouco ? 0.1 : 0.2;
  const mais = (re: string) => new RegExp(`\\bmais (?:\\w+ )?(${re})\\b`).test(t);
  const menos = (re: string) => new RegExp(`\\bmenos (${re})\\b`).test(t);
  const TORCER = 'torcid[oa]|torcao|girad[oa]|espiral';
  if (mais('alt[oa]|altinh[oa]|altura|comprid[oa]') || menos('baix[oa]')) v.alturaMm *= 1 + f;
  if (mais('baix[oa]|baixinh[oa]|curt[oa]') || menos('alt[oa]|altura')) v.alturaMm *= 1 - f;
  if (mais('larg[oa]|largura|gord[oa]|abert[oa]') || menos('estreit[oa]|fin[oa]')) {
    v.diametroTopoMm *= 1 + f;
    if (!/abert/.test(t)) v.diametroBaseMm *= 1 + f;
  }
  if (mais('estreit[oa]|fin[oa]|fechad[oa]|magr[oa]') || menos('larg[oa]|abert[oa]')) {
    v.diametroTopoMm *= 1 - f;
    if (!/(fechad|abert)/.test(t)) v.diametroBaseMm *= 1 - f;
  }
  const sentido = Math.sign(v.torcaoGraus) || 1;
  if (mais(TORCER)) v.torcaoGraus += sentido * (pouco ? 20 : 40);
  if (menos(TORCER))
    v.torcaoGraus = sentido * Math.max(0, Math.abs(v.torcaoGraus) - (pouco ? 20 : 40));
  if (mais('redond[oa]|barrigud[oa]|cheio|bojud[oa]')) v.barrigaMm += pouco ? 4 : 8;
  if (menos('redond[oa]|barrigud[oa]|cheio|bojud[oa]') || mais('ret[oa]'))
    v.barrigaMm -= Math.sign(v.barrigaMm) * Math.min(Math.abs(v.barrigaMm), pouco ? 4 : 8);
  if (mais('relevo|textura|fund[oa]|marcad[oa]')) v.textura.profundidadeMm += pouco ? 0.5 : 1;
  if (menos('relevo|textura|marcad[oa]')) v.textura.profundidadeMm -= pouco ? 0.5 : 1;
  if (mais('gross[oa]|resistente|firme')) v.paredeMm += pouco ? 0.3 : 0.6;
  if (/\bmaior\b/.test(t)) escalar(v, 1 + f);
  if (/\bmenor\b/.test(t)) escalar(v, 1 - f);

  // Trocas diretas: "deixa liso", "com ondas", "sem pratinho".
  const trocas: [RegExp, (v: Vaso) => void][] = [
    [
      /\b(deixa|deixe|quero|faz|faca|bem)? ?(lis[oa]|sem textura|sem relevo)\b/,
      (x) => {
        x.textura.tipo = 'lisa';
      },
    ],
    [
      /\b(facetad[oa]|com facetas|geometric[oa])\b/,
      (x) => {
        x.textura = { ...x.textura, tipo: 'facetas', quantidade: 8 };
      },
    ],
    [
      /\b(canelad[oa]|caneluras|concha)\b/,
      (x) => {
        x.textura = {
          ...x.textura,
          tipo: 'canelada',
          profundidadeMm: x.textura.profundidadeMm || 2,
        };
      },
    ],
    [
      /\b(com ondas|ondulad[oa])\b/,
      (x) => {
        x.textura = {
          ...x.textura,
          tipo: 'ondas',
          profundidadeMm: x.textura.profundidadeMm || 2.5,
        };
      },
    ],
    [
      /\b(sem torcao|sem torcer|sem espiral)\b/,
      (x) => {
        x.torcaoGraus = 0;
      },
    ],
    [
      /\bsem (o )?(pratinho|prato)\b/,
      (x) => {
        x.pratinho = false;
      },
    ],
    [
      /\bcom (o |um )?(pratinho|prato)\b/,
      (x) => {
        x.pratinho = true;
      },
    ],
    [
      /\b(sem furos?|cachepo)\b/,
      (x) => {
        x.furos.quantidade = 0;
      },
    ],
  ];
  for (const [re, muda] of trocas) if (re.test(t)) muda(v);
  Object.assign(v, medidasExplicitas(texto));
  return JSON.stringify(v) === antes ? null : limitarVaso(v);
}
