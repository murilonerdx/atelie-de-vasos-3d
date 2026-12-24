import type { Vaso } from '@atelie/contratos';

export const TAU = Math.PI * 2;

export class MedidaImpossivel extends Error {}

/** Raio nominal (envelope externo) na altura relativa t: 0 = base, 1 = borda. */
export function raioNominal(p: Vaso, t: number) {
  const rb = p.diametroBaseMm / 2;
  const rt = p.diametroTopoMm / 2;
  return rb + (rt - rb) * t + p.barrigaMm * Math.sin(Math.PI * t);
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

export function recuoMaximo(p: Vaso, r: number) {
  if (p.textura.tipo === 'lisa') return 0;
  if (p.textura.tipo === 'facetas') return r * (1 - Math.cos(Math.PI / p.textura.quantidade));
  return p.textura.profundidadeMm;
}

/** A parede é medida na perpendicular: em trecho inclinado, o recuo horizontal é maior. */
export function raioInterno(p: Vaso, t: number) {
  const e = 1e-3;
  const dr = (raioNominal(p, t + e) - raioNominal(p, t - e)) / (2 * e * p.alturaMm);
  const r = raioNominal(p, t);
  return r - recuoMaximo(p, r) - p.paredeMm * Math.sqrt(1 + dr * dr);
}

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
