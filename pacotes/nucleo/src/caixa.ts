// Caixa de papelão sob medida. Cada face é um painel plano preso ao vizinho por uma dobra.
// O molde para cortar, a caixa montada em 3D e o PDF saem desta mesma conta.
import type { PedidoDeCaixa, TamanhoLido } from '@atelie/contratos';
import type { Medidas } from './conferencia.ts';

/** Vaso em cima do pratinho, como viaja na caixa. */
export function tamanhoParaCaixa({ vaso, pratinho }: Medidas): TamanhoLido {
  const cima = (n: number) => Math.ceil(n);
  return {
    larguraMm: cima(Math.max(vaso.larguraMm, pratinho?.larguraMm ?? 0)),
    profundidadeMm: cima(Math.max(vaso.profundidadeMm, pratinho?.profundidadeMm ?? 0)),
    // O fundo do pratinho tem poucos milímetros. Um quarto da altura dele cobre com sobra.
    alturaMm: cima(vaso.alturaMm + (pratinho?.alturaMm ?? 0) / 4),
  };
}

type P = [number, number];
type P3 = [number, number, number];
export type Trecho = [P, P];

export interface PainelDaCaixa {
  id: string;
  nome: string;
  /** Contorno no papelão aberto, em mm. */
  contorno: P[];
  /** Linha que prende o painel ao vizinho. Orientada para a dobra subir. */
  dobra: Trecho | null;
  pai: string | null;
  graus: number;
  /** Parte do movimento em que dobra: 0 é aberta, 1 é fechada. */
  de: number;
  ate: number;
  /** Aba que recebe cola. */
  cola: boolean;
}
export interface Molde {
  paineis: PainelDaCaixa[];
  cortes: Trecho[];
  dobras: Trecho[];
  /** Tamanho do papelão aberto. */
  larguraMm: number;
  alturaMm: number;
  dentro: { larguraMm: number; profundidadeMm: number; alturaMm: number };
  fora: { larguraMm: number; profundidadeMm: number; alturaMm: number };
  papelaoMm: number;
  /** Centro do fundo, por dentro, com a caixa fechada, e a direção "para cima". */
  fundo: { centro: P3; cima: 'y' | 'z' };
  /** Só na caixa de presente: a tampa vira e desce sobre a base. */
  tampa: { raiz: string; centro: P; destino: P3 } | null;
}

const RAD = Math.PI / 180;
const perto = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const arredondar = (n: number) => Math.round(n * 100) / 100;

/** Orienta a dobra para que o painel suba, e não desça. */
function orientar(contorno: P[], [a, b]: Trecho): Trecho {
  const n = contorno.length;
  const cx = contorno.reduce((s, p) => s + p[0], 0) / n - a[0];
  const cy = contorno.reduce((s, p) => s + p[1], 0) / n - a[1];
  return (b[0] - a[0]) * cy - (b[1] - a[1]) * cx > 0 ? [a, b] : [b, a];
}

/** Tira de um trecho as partes que já são dobra. O que sobra é corte. */
function semDobras([a, b]: Trecho, dobras: Trecho[]): Trecho[] {
  const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = [(b[0] - a[0]) / comprimento, (b[1] - a[1]) / comprimento];
  const naLinha = ([x, y]: P) => perto((x - a[0]) * uy - (y - a[1]) * ux, 0);
  const posicao = ([x, y]: P) => (x - a[0]) * ux + (y - a[1]) * uy;
  let livres: [number, number][] = [[0, comprimento]];
  for (const [p, q] of dobras) {
    if (!naLinha(p) || !naLinha(q)) continue;
    const de = Math.min(posicao(p), posicao(q));
    const ate = Math.max(posicao(p), posicao(q));
    livres = livres.flatMap(([i, f]): [number, number][] => [
      [i, Math.min(f, de)],
      [Math.max(i, ate), f],
    ]);
    livres = livres.filter(([i, f]) => f - i > 1e-6);
  }
  const ponto = (s: number): P => [a[0] + ux * s, a[1] + uy * s];
  return livres.map(([i, f]) => [ponto(i), ponto(f)]);
}

const retangulo = (x0: number, y0: number, x1: number, y1: number): P[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

type Dados = Partial<Pick<PainelDaCaixa, 'graus' | 'cola'>>;
class Montador {
  paineis: PainelDaCaixa[] = [];
  raiz(id: string, nome: string, contorno: P[]) {
    this.paineis.push({
      id,
      nome,
      contorno,
      dobra: null,
      pai: null,
      graus: 0,
      de: 0,
      ate: 1,
      cola: false,
    });
  }
  preso(
    pai: string,
    id: string,
    nome: string,
    contorno: P[],
    dobra: Trecho,
    [de, ate]: [number, number],
    { graus = 90, cola = false }: Dados = {},
  ) {
    this.paineis.push({
      id,
      nome,
      contorno,
      dobra: orientar(contorno, dobra),
      pai,
      graus,
      de,
      ate,
      cola,
    });
  }
  fechar(resto: Omit<Molde, 'paineis' | 'cortes' | 'dobras' | 'larguraMm' | 'alturaMm'>): Molde {
    // O molde começa no canto do papelão.
    const pontos = this.paineis.flatMap((p) => p.contorno);
    const x0 = Math.min(...pontos.map((p) => p[0]));
    const y0 = Math.min(...pontos.map((p) => p[1]));
    const mover = ([x, y]: P): P => [x - x0, y - y0];
    for (const p of this.paineis) {
      p.contorno = p.contorno.map(mover);
      if (p.dobra) p.dobra = [mover(p.dobra[0]), mover(p.dobra[1])];
    }
    const dobras = this.paineis.flatMap((p) => (p.dobra ? [p.dobra] : []));
    const cortes = this.paineis.flatMap(({ contorno }) =>
      contorno.flatMap((a, i) => semDobras([a, contorno[(i + 1) % contorno.length] as P], dobras)),
    );
    const [cx, cy, cz] = resto.fundo.centro;
    return {
      ...resto,
      fundo: { ...resto.fundo, centro: [cx - x0, cy - y0, cz] },
      tampa: resto.tampa && {
        ...resto.tampa,
        centro: mover(resto.tampa.centro),
        destino: [resto.tampa.destino[0] - x0, resto.tampa.destino[1] - y0, resto.tampa.destino[2]],
      },
      paineis: this.paineis,
      dobras,
      cortes,
      larguraMm: arredondar(Math.max(...pontos.map((p) => p[0])) - x0),
      alturaMm: arredondar(Math.max(...pontos.map((p) => p[1])) - y0),
    };
  }
}

export function calcularCaixa(p: PedidoDeCaixa): Molde {
  const lados = [p.larguraMm, p.profundidadeMm].map((x) => x + 2 * p.folgaMm);
  const dentro = {
    larguraMm: Math.max(...lados),
    profundidadeMm: Math.min(...lados),
    alturaMm: p.alturaMm + 2 * p.folgaMm,
  };
  return p.tipo === 'abas' ? deAbas(dentro, p.papelaoMm) : deTampa(dentro, p.papelaoMm);
}

/** Caixa de envio comum: quatro lados em fila e quatro abas em cima e embaixo. */
function deAbas(dentro: Molde['dentro'], e: number): Molde {
  const m = new Montador();
  // As dobras passam no meio da espessura: cada lado mede o vão de dentro mais uma espessura.
  const C = dentro.larguraMm + e;
  const L = dentro.profundidadeMm + e;
  const A = dentro.alturaMm + 2 * e; // as abas ficam em duas camadas em cima e embaixo
  const aba = L / 2 - 0.5;
  const vao = (e + 2) / 2; // metade do rasgo entre as abas, para uma não raspar na outra
  const cola = Math.min(35, Math.max(18, L * 0.3));
  // O último lado fecha por cima da aba de cola e é um pouco menor.
  const larguras = [C, L, C, L - e / 2];
  const nomes = ['Frente', 'Lado direito', 'Costas', 'Lado esquerdo'];
  let x = 0;
  larguras.forEach((l, i) => {
    const contorno = retangulo(x, 0, x + l, A);
    const id = `lado${i}`;
    if (i === 0) m.raiz(id, nomes[i] as string, contorno);
    else
      m.preso(
        `lado${i - 1}`,
        id,
        nomes[i] as string,
        contorno,
        [
          [x, 0],
          [x, A],
        ],
        [0, 0.5],
      );
    // As abas menores entram primeiro. O grau a mais deixa as maiores passarem por cima.
    const menor = i % 2 === 1;
    const giro = {
      graus: 90 + (menor ? Math.asin(Math.min(1, e / aba)) / RAD : 0),
    };
    const quando: [number, number] = menor ? [0.5, 0.72] : [0.75, 1];
    const [a, b] = [x + vao, x + l - vao];
    const tipo = menor ? 'Aba de dentro' : 'Aba de fora';
    m.preso(
      id,
      `${id}-cima`,
      tipo,
      retangulo(a, A, b, A + aba),
      [
        [a, A],
        [b, A],
      ],
      quando,
      giro,
    );
    m.preso(
      id,
      `${id}-baixo`,
      tipo,
      retangulo(a, -aba, b, 0),
      [
        [a, 0],
        [b, 0],
      ],
      quando,
      giro,
    );
    x += l;
  });
  const canto = Math.min(cola * 0.6, A * 0.2);
  m.preso(
    'lado0',
    'cola',
    'Aba de cola',
    [
      [0, vao],
      [0, A - vao],
      [-cola, A - vao - canto],
      [-cola, vao + canto],
    ],
    [
      [0, vao],
      [0, A - vao],
    ],
    [0, 0.45],
    { cola: true, graus: 90 + Math.asin(Math.min(1, e / cola)) / RAD },
  );
  return m.fechar({
    dentro,
    fora: {
      larguraMm: dentro.larguraMm + 2 * e,
      profundidadeMm: dentro.profundidadeMm + 2 * e,
      alturaMm: dentro.alturaMm + 4 * e,
    },
    papelaoMm: e,
    fundo: { centro: [C / 2, e, L / 2], cima: 'y' },
    tampa: null,
  });
}

/** Bandeja com quatro paredes e quatro abas de cola nos cantos. */
function bandeja(
  m: Montador,
  id: string,
  nome: string,
  x: number,
  C: number,
  L: number,
  A: number,
  e: number,
) {
  const parede = (lado: string, contorno: P[], dobra: Trecho) =>
    m.preso(id, `${id}-${lado}`, `Parede da ${nome}`, contorno, dobra, [0.25, 0.7]);
  m.raiz(id, nome === 'tampa' ? 'Tampa' : 'Fundo', retangulo(x, 0, x + C, L));
  parede('frente', retangulo(x, -A, x + C, 0), [
    [x, 0],
    [x + C, 0],
  ]);
  parede('costas', retangulo(x, L, x + C, L + A), [
    [x, L],
    [x + C, L],
  ]);
  const folga = e + 1;
  parede('esquerda', retangulo(x - A, folga / 2, x, L - folga / 2), [
    [x, folga / 2],
    [x, L - folga / 2],
  ]);
  parede('direita', retangulo(x + C, folga / 2, x + C + A, L - folga / 2), [
    [x + C, folga / 2],
    [x + C, L - folga / 2],
  ]);
  // As abas saem da frente e das costas e colam por dentro das paredes do lado.
  const aba = Math.min(30, Math.max(12, L * 0.3));
  const chanfro = Math.min(aba * 0.35, A * 0.2);
  for (const [lado, y, s] of [
    ['frente', 0, -1],
    ['costas', L, 1],
  ] as const)
    for (const [ponta, bx, d] of [
      ['a', x, -1],
      ['b', x + C, 1],
    ] as const) {
      const [perto, longe] = [y + s * folga, y + s * A];
      m.preso(
        `${id}-${lado}`,
        `${id}-${lado}-${ponta}`,
        'Aba de cola',
        [
          [bx, perto],
          [bx + d * aba, perto + s * chanfro],
          [bx + d * aba, longe - s * chanfro],
          [bx, longe],
        ],
        [
          [bx, perto],
          [bx, longe],
        ],
        [0, 0.25],
        { cola: true, graus: 90 + Math.asin(Math.min(1, e / aba)) / RAD },
      );
    }
}

/** Caixa de presente: uma base e uma tampa que desce por cima dela. */
function deTampa(dentro: Molde['dentro'], e: number): Molde {
  const m = new Montador();
  // As abas de cola ficam dentro, contra as paredes do lado: tiram uma espessura de cada ponta.
  const C = dentro.larguraMm + 3 * e;
  const L = dentro.profundidadeMm + e;
  const A = dentro.alturaMm + e / 2;
  const jogo = 1.5; // a tampa precisa correr sem prender
  const Ct = C + 4 * e + 2 * jogo;
  const Lt = L + 2 * e + 2 * jogo;
  const At = Math.max(25, Math.min(A, dentro.alturaMm * 0.35)) + e / 2;
  bandeja(m, 'base', 'base', 0, C, L, A, e);
  const x = C + A + 10 + At;
  bandeja(m, 'tampa', 'tampa', x, Ct, Lt, At, e);
  return m.fechar({
    dentro,
    fora: {
      larguraMm: Ct + e,
      profundidadeMm: Lt + e,
      alturaMm: A + 1.5 * e,
    },
    papelaoMm: e,
    fundo: { centro: [C / 2, L / 2, e / 2], cima: 'z' },
    tampa: { raiz: 'tampa', centro: [x + Ct / 2, Lt / 2], destino: [C / 2, L / 2, A + e / 2] },
  });
}

type Mover = (p: P3) => P3;
const girarEm =
  ([a, b]: Trecho, graus: number): Mover =>
  ([x, y, z]) => {
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uy] = [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
    const [px, py] = [x - a[0], y - a[1]];
    const [c, s] = [Math.cos(graus * RAD), Math.sin(graus * RAD)];
    const k = (ux * px + uy * py) * (1 - c);
    return [
      a[0] + px * c + uy * z * s + ux * k,
      a[1] + py * c - ux * z * s + uy * k,
      z * c + (ux * py - uy * px) * s,
    ];
  };
const entre = (t: number, de: number, ate: number) => {
  const k = Math.min(1, Math.max(0, (t - de) / (ate - de)));
  return k * k * (3 - 2 * k);
};

export interface FaceDobrada {
  id: string;
  cola: boolean;
  vertices: Float32Array;
  triangulos: Uint32Array;
}

/** Cada painel na posição em que está quando a caixa fechou até `t` (0 aberta, 1 fechada). */
export function dobrarCaixa(molde: Molde, t: number): FaceDobrada[] {
  const movimentos = new Map<string, Mover>();
  return molde.paineis.map((p) => {
    let mover: Mover = (x) => x;
    if (p.dobra && p.pai) {
      const proprio = girarEm(p.dobra, p.graus * entre(t, p.de, p.ate));
      const doPai = movimentos.get(p.pai) as Mover;
      mover = (x) => doPai(proprio(x));
    } else if (molde.tampa?.raiz === p.id) {
      const { centro, destino } = molde.tampa;
      const k = entre(t, 0.72, 1);
      const [c, s] = [Math.cos(Math.PI * k), Math.sin(Math.PI * k)];
      const sobe = Math.sin(Math.PI * k) * destino[2] * 0.6;
      mover = ([x, y, z]) => {
        const dy = y - centro[1];
        return [
          x + (destino[0] - centro[0]) * k,
          centro[1] + (destino[1] - centro[1]) * k + dy * c - z * s,
          dy * s + z * c + destino[2] * k + sobe,
        ];
      };
    }
    movimentos.set(p.id, mover);
    const n = p.contorno.length;
    const meia = molde.papelaoMm / 2;
    const vertices = new Float32Array(
      [-meia, meia].flatMap((z) => p.contorno.flatMap(([x, y]) => mover([x, y, z]))),
    );
    const horario =
      p.contorno.reduce((s, [x, y], i) => {
        const [x2, y2] = p.contorno[(i + 1) % n] as P;
        return s + x * y2 - x2 * y;
      }, 0) < 0;
    const triangulos: number[] = [];
    const por = (a: number, b: number, c: number) =>
      triangulos.push(...(horario ? [a, c, b] : [a, b, c]));
    for (let i = 1; i < n - 1; i++) {
      por(0, i + 1, i);
      por(n, n + i, n + i + 1);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      por(i, j, n + j);
      por(i, n + j, n + i);
    }
    return { id: p.id, cola: p.cola, vertices, triangulos: new Uint32Array(triangulos) };
  });
}

const n2 = (n: number) => String(arredondar(n));

/** Molde em tamanho real. Preto corta, azul tracejado dobra. */
export function svgDaCaixa(m: Molde): string {
  const trechos = (lista: Trecho[]) =>
    lista
      .map(([a, b]) => `M${n2(a[0])} ${n2(m.alturaMm - a[1])}L${n2(b[0])} ${n2(m.alturaMm - b[1])}`)
      .join('');
  const [l, a] = [n2(m.larguraMm + 4), n2(m.alturaMm + 4)];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${l}mm" height="${a}mm" viewBox="-2 -2 ${l} ${a}" fill="none" stroke-width="0.4"><path id="corte" stroke="#000" d="${trechos(m.cortes)}"/><path id="dobra" stroke="#0a4fd6" stroke-dasharray="6 3" d="${trechos(m.dobras)}"/></svg>`;
}
