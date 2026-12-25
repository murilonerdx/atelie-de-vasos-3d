import type { Vaso } from '@atelie/contratos';
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { referenciaDaForma } from './formas.ts';
import type { Malha } from './motor.ts';
import { raioInterno } from './perfil.ts';

export interface Caixa {
  larguraMm: number;
  profundidadeMm: number;
  alturaMm: number;
}

export function medirCaixa({ vertices: v }: Malha): Caixa {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i++) {
    const k = i % 3;
    min[k] = Math.min(min[k] as number, v[i] as number);
    max[k] = Math.max(max[k] as number, v[i] as number);
  }
  const lado = (k: number) => (max[k] as number) - (min[k] as number);
  return { larguraMm: lado(0), profundidadeMm: lado(1), alturaMm: lado(2) };
}

/** Área somada abaixo da qual um trecho inclinado é menor que o fio da impressora e não conta. */
const AREA_DESPREZIVEL_MM2 = 1.5;

/**
 * Maior inclinação para fora, a partir da vertical: 0 = parede reta, 90 = teto.
 * A união das peças deixa lascas menores que um ponto do bico; vale o ângulo a partir do qual a área
 * somada passa do desprezível.
 */
export function balancoMaximo({ vertices, triangulos: t }: Malha) {
  const v = vertices as unknown as number[];
  const tri = t as unknown as number[];
  const areas = new Float64Array(901); // de 0,1 em 0,1 grau
  const piores = new Float64Array(901);
  for (let i = 0; i < t.length; i += 3) {
    const a = (tri[i] as number) * 3;
    const b = (tri[i + 1] as number) * 3;
    const c = (tri[i + 2] as number) * 3;
    const [ax, ay, az] = [v[a] as number, v[a + 1] as number, v[a + 2] as number];
    const [bx, by, bz] = [v[b] as number, v[b + 1] as number, v[b + 2] as number];
    const [cx, cy, cz] = [v[c] as number, v[c + 1] as number, v[c + 2] as number];
    if (Math.max(az, bz, cz) < 0.05) continue; // encostado na mesa
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const L = Math.hypot(nx, ny, nz);
    if (L <= 1e-6) continue;
    const graus = (Math.asin(Math.min(1, Math.max(0, -nz / L))) * 180) / Math.PI;
    const k = Math.floor(graus * 10);
    areas[k] = (areas[k] as number) + L / 2;
    piores[k] = Math.max(piores[k] as number, graus);
  }
  let soma = 0;
  for (let k = 900; k >= 0; k--) {
    soma += areas[k] as number;
    if (soma >= AREA_DESPREZIVEL_MM2) return piores[k] as number;
  }
  return 0;
}

/**
 * Menor distância entre a superfície de dentro e a de fora, medida na peça pronta.
 * Não usa a espessura pedida: se o desenho falhar, a medida mostra.
 */
export function paredeMinima({ vertices: v, triangulos: t }: Malha, p: Vaso) {
  const forma = referenciaDaForma(p);
  const raioDoFundo = raioInterno(p, p.fundoMm / p.alturaMm);
  const fora: number[] = [];
  const dentro = new Set<number>();
  const x = (i: number) => v[i * 3] as number;
  const y = (i: number) => v[i * 3 + 1] as number;
  const z = (i: number) => v[i * 3 + 2] as number;
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] as number;
    const b = t[i + 1] as number;
    const c = t[i + 2] as number;
    const nx = (y(b) - y(a)) * (z(c) - z(a)) - (z(b) - z(a)) * (y(c) - y(a));
    const ny = (z(b) - z(a)) * (x(c) - x(a)) - (x(b) - x(a)) * (z(c) - z(a));
    const nz = (x(b) - x(a)) * (y(c) - y(a)) - (y(b) - y(a)) * (x(c) - x(a));
    if (Math.hypot(nx, ny) < 1e-3 * Math.abs(nz)) continue; // borda, fundo e base: planos
    if (forma && [a, b, c].every((k) => forma.naBoca(x(k), y(k), z(k)))) continue; // boca inclinada
    const mz = (z(a) + z(b) + z(c)) / 3;
    const [cx, cy] = forma ? forma.centro(mz) : [0, 0];
    const mx = (x(a) + x(b) + x(c)) / 3 - cx;
    const my = (y(a) + y(b) + y(c)) / 3 - cy;
    if (mz < p.fundoMm && Math.hypot(mx, my) < raioDoFundo) continue; // parede de um furo
    if (nx * mx + ny * my > 0) fora.push(a, b, c);
    else for (const k of [a, b, c]) dentro.add(k);
  }
  if (fora.length === 0 || dentro.size === 0) return 0;
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(v, 3));
  geo.setIndex(new BufferAttribute(new Uint32Array(fora), 1));
  const bvh = new MeshBVH(geo);
  const ponto = new Vector3();
  const alvo = { point: new Vector3(), distance: 0, faceIndex: 0 };
  let menor = Infinity;
  for (const k of dentro) {
    ponto.set(x(k), y(k), z(k));
    const r = bvh.closestPointToPoint(ponto, alvo, 0, menor);
    if (r) menor = Math.min(menor, r.distance);
  }
  return menor;
}
