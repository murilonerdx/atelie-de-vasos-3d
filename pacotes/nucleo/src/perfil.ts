import type { Vaso } from '@atelie/contratos';

export const TAU = Math.PI * 2;

export class MedidaImpossivel extends Error {}

/** Raio nominal (envelope externo) na altura relativa t: 0 = base, 1 = borda. */
export function raioNominal(p: Vaso, t: number) {
  const rb = p.diametroBaseMm / 2;
  const rt = p.diametroTopoMm / 2;
  return rb + (rt - rb) * t + p.barrigaMm * Math.sin(Math.PI * t) + relevoDeLado(p, t);
}

/** Gomos, ondas e degraus. Zero na base e na borda, para as medidas pedidas continuarem valendo. */
function relevoDeLado({ silhueta, alturaMm }: Vaso, t: number) {
  if (silhueta === 'simples') return 0;
  const n = Math.max(2, Math.round(alturaMm / 38));
  const passo = alturaMm / n;
  const u = Math.min(1, Math.max(0, t)) * n;
  if (silhueta === 'gomos') return passo * 0.17 * Math.abs(Math.sin(Math.PI * u));
  if (silhueta === 'ondulada') return passo * 0.075 * Math.sin(TAU * u);
  const f = u % 1;
  return passo * 0.16 * (f < 0.4 ? f / 0.4 : (1 - f) / 0.6);
}

/** Quanto a textura entra na parede. Nunca negativo: a textura não aumenta o diâmetro pedido. */
export function recuo(p: Vaso, r: number, ang: number) {
  const { tipo, quantidade: n, profundidadeMm: d } = p.textura;
  if (tipo === 'ondas') return (d * (1 - Math.cos(n * ang))) / 2;
  if (tipo === 'canelada') return d * Math.abs(Math.sin((n * ang) / 2));
  if (tipo === 'facetas') {
    const passo = TAU / n;
    const a = (((ang % passo) + passo) % passo) - passo / 2;
    return r - (r * Math.cos(passo / 2)) / Math.cos(a);
  }
  return 0;
}

/** Foto sem outro desenho em volta usa a profundidade padrão. */
export const profundidadeDaArte = (p: Vaso) =>
  p.arte?.profundidadeMm ?? (p.fotos.length > 0 ? 2 : 0);

export function recuoMaximo(p: Vaso, r: number) {
  const arte = profundidadeDaArte(p);
  if (p.textura.tipo === 'lisa') return arte;
  if (p.textura.tipo === 'facetas')
    return arte + r * (1 - Math.cos(Math.PI / p.textura.quantidade));
  return arte + p.textura.profundidadeMm;
}

/** Contorno formado por lados retos com cantos suaves; o meio de cada lado fica a 1 do centro. */
const lados = (n: number, p: number) => (a: number) => {
  let soma = 0;
  for (let k = 0; k < n; k++) soma += Math.max(0, Math.cos(a + Math.PI / 2 - (k * TAU) / n)) ** p;
  return soma ** (-1 / p);
};

/** Coração com a ponta para a frente, em tabela, com o vão entre os lados suavizado. */
const CORACAO = (() => {
  const N = 360;
  const bruto = new Float64Array(N);
  const pontos = Array.from({ length: 2000 }, (_, i) => {
    const t = (i / 2000) * TAU;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5;
    return [Math.atan2(y, x), Math.hypot(x, y)] as const;
  });
  for (const [a, r] of pontos) {
    const i = Math.round(((a + TAU) % TAU) * (N / TAU)) % N;
    bruto[i] = Math.max(bruto[i] as number, r);
  }
  for (let i = 1; i < N; i++) if (!bruto[i]) bruto[i] = bruto[i - 1] as number;
  if (!bruto[0]) bruto[0] = bruto[N - 1] as number;
  const suave = bruto.map((_, i) => {
    let soma = 0;
    for (let k = -7; k <= 7; k++) soma += bruto[(i + k + N) % N] as number;
    return (soma / 15) ** 0.8;
  });
  const maior = Math.max(...suave);
  return suave.map((x) => x / maior);
})();

/** Multiplica o raio em cada direção. */
const CONTORNO: Record<Vaso['formato'], (a: number) => number> = {
  redondo: () => 1,
  quadrado: lados(4, 8),
  hexagonal: lados(6, 26),
  flor: (a) => 0.8 + 0.2 * Math.sqrt(Math.cos(3 * (a + Math.PI / 2)) ** 2 + 0.02),
  estrela: (a) => 0.72 + 0.28 * ((1 + Math.cos(5 * (a - Math.PI / 2))) / 2) ** 1.4,
  triangular: (a) => 0.84 + 0.16 * Math.cos(3 * (a - Math.PI / 2)),
  trevo: (a) => 0.78 + 0.22 * Math.sqrt(Math.cos(2 * a) ** 2 + 0.03),
  nuvem: (a) => 0.87 + 0.13 * Math.sqrt(Math.cos(4 * a) ** 2 + 0.02),
  gota: (a) => 0.76 + 0.24 * ((1 - Math.sin(a)) / 2) ** 3,
  sol: (a) => 0.88 + 0.12 * ((1 + Math.cos(12 * (a + Math.PI / 2))) / 2) ** 1.5,
  coracao: (a) => {
    const n = CORACAO.length;
    const x = ((((a % TAU) + TAU) % TAU) / TAU) * n;
    const i = Math.floor(x) % n;
    return (CORACAO[i] as number) * (1 - (x % 1)) + (CORACAO[(i + 1) % n] as number) * (x % 1);
  },
};
export const contorno = (p: Vaso, ang: number) => CONTORNO[p.formato](ang);

/** Superfície de fora sem os relevos, já torcida. `z` em mm, a partir da base do vaso. */
export function raioEnvelope(p: Vaso, z: number, ang: number) {
  const t = Math.min(1, Math.max(0, z / p.alturaMm));
  return raioNominal(p, t) * contorno(p, ang - (p.torcaoGraus * Math.PI * t) / 180);
}

const ANGULOS = Array.from({ length: 120 }, (_, i) => (i / 120) * TAU);
export const maiorContorno = (p: Vaso) =>
  p.formato === 'redondo' ? 1 : Math.max(...ANGULOS.map((a) => contorno(p, a)));

/** Superfície de fora, já com a textura. */
export function raioExterno(p: Vaso, t: number, ang: number) {
  const r = raioNominal(p, t) * contorno(p, ang);
  return r - recuo(p, r, ang);
}

/** A parede é medida na perpendicular: em trecho inclinado, o recuo horizontal é maior. */
export function raioDeDentro(p: Vaso, t: number, ang: number) {
  const e = 1e-3;
  const dr = (raioNominal(p, t + e) - raioNominal(p, t - e)) / (2 * e * p.alturaMm);
  const r = raioNominal(p, t);
  if (p.formato === 'redondo') return r - recuoMaximo(p, r) - p.paredeMm * Math.sqrt(1 + dr * dr);
  const c = contorno(p, ang);
  const dc = (contorno(p, ang + 0.01) - contorno(p, ang - 0.01)) / 0.02 / c;
  return r * c - recuoMaximo(p, r * c) - p.paredeMm * Math.hypot(1, dr * c, dc);
}

/** Menor raio livre por dentro, na altura relativa t. */
export const raioInterno = (p: Vaso, t: number) =>
  p.formato === 'redondo'
    ? raioDeDentro(p, t, 0)
    : Math.min(...ANGULOS.map((a) => raioDeDentro(p, t, a)));

/** Distância do centro do vaso ao centro de cada furo. */
export const orbitaDosFuros = (p: Vaso) =>
  p.furos.quantidade > 1 ? raioInterno(p, p.fundoMm / p.alturaMm) * 0.5 : 0;

/** Menor faixa de material entre dois furos, ou entre um furo e a parede. */
export function sobraEntreFuros(p: Vaso) {
  const { quantidade: n, diametroMm: d } = p.furos;
  if (n === 0) return Number.POSITIVE_INFINITY;
  const orbita = orbitaDosFuros(p);
  const ateParede = raioInterno(p, p.fundoMm / p.alturaMm) - orbita - d / 2;
  return n === 1 ? ateParede : Math.min(ateParede, 2 * orbita * Math.sin(Math.PI / n) - d);
}
