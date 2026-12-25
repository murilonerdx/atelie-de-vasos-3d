// Desenha as peças em uma imagem, sem placa de vídeo. Serve ao PDF, à vitrine e ao aparelho sem 3D.
import { zlibSync } from 'fflate';
import type { Malha } from './motor.ts';

/** Pontos soltos com a direção da superfície: curvas ficam lisas e quinas continuam vivas. */
export function superficie({ vertices: v, triangulos: t }: Malha, cosQuina = 0.8) {
  const nTri = t.length / 3;
  const faces = new Float32Array(t.length); // direção vezes área
  const unit = new Float32Array(t.length);
  for (let i = 0; i < t.length; i += 3) {
    const a = (t[i] as number) * 3;
    const b = (t[i + 1] as number) * 3;
    const c = (t[i + 2] as number) * 3;
    const u = [0, 1, 2].map((k) => (v[b + k] as number) - (v[a + k] as number)) as number[];
    const w = [0, 1, 2].map((k) => (v[c + k] as number) - (v[a + k] as number)) as number[];
    const n = [
      (u[1] as number) * (w[2] as number) - (u[2] as number) * (w[1] as number),
      (u[2] as number) * (w[0] as number) - (u[0] as number) * (w[2] as number),
      (u[0] as number) * (w[1] as number) - (u[1] as number) * (w[0] as number),
    ];
    const L = Math.hypot(...n) || 1;
    faces.set(n, i);
    unit.set(
      n.map((x) => x / L),
      i,
    );
  }
  const inicio = new Uint32Array(v.length / 3 + 1);
  for (const k of t) inicio[k + 1] = (inicio[k + 1] as number) + 1;
  for (let i = 1; i < inicio.length; i++)
    inicio[i] = (inicio[i] as number) + (inicio[i - 1] as number);
  const cursor = inicio.slice();
  const vizinhos = new Uint32Array(t.length);
  for (let i = 0; i < t.length; i++) {
    const k = t[i] as number;
    vizinhos[cursor[k] as number] = Math.floor(i / 3);
    cursor[k] = (cursor[k] as number) + 1;
  }
  const posicoes = new Float32Array(nTri * 9);
  const normais = new Float32Array(nTri * 9);
  for (let i = 0; i < t.length; i++) {
    const k = t[i] as number;
    const f = Math.floor(i / 3) * 3;
    const ux = unit[f] as number;
    const uy = unit[f + 1] as number;
    const uz = unit[f + 2] as number;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let j = inicio[k] as number; j < (inicio[k + 1] as number); j++) {
      const g = (vizinhos[j] as number) * 3;
      const cos =
        ux * (unit[g] as number) + uy * (unit[g + 1] as number) + uz * (unit[g + 2] as number);
      if (cos < cosQuina) continue;
      nx += faces[g] as number;
      ny += faces[g + 1] as number;
      nz += faces[g + 2] as number;
    }
    const L = Math.hypot(nx, ny, nz) || 1;
    normais.set([nx / L, ny / L, nz / L], i * 3);
    posicoes.set(v.subarray(k * 3, k * 3 + 3), i * 3);
  }
  return { posicoes, normais };
}

export type Cor = readonly [number, number, number];
export const corDeHex = (hex: string): Cor => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export interface OpcoesDesenho {
  largura: number;
  altura: number;
  /** Inclinação da câmera, em graus: 0 = de frente, 90 = de cima. */
  elevacao?: number;
  /** Área mostrada, em mm. Por padrão, enquadra as peças com folga. */
  escalaPxPorMm?: number;
  /** Cor de fundo. Sem ela, o fundo fica transparente. */
  fundo?: Cor;
}

export interface Imagem {
  largura: number;
  altura: number;
  rgba: Uint8Array;
  /** Quantos pontos da imagem equivalem a 1 mm. */
  pxPorMm: number;
}

/**
 * Sombra de contato: escurece o que fica logo atrás de uma saliência. Sem ela, um relevo cheio
 * visto de frente quase some, porque tem a mesma cor da parede.
 */
function sombrear(cores: Float32Array, prof: Float32Array, W: number, H: number, esc: number) {
  const VOLTAS = [0.7, 1.5, 2.6]; // mm
  const LADOS = 12;
  const passos = VOLTAS.flatMap((mm) =>
    Array.from({ length: LADOS }, (_, i) => {
      const a = (i / LADOS) * Math.PI * 2;
      const r = Math.max(1, mm * esc);
      return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), mm] as const;
    }),
  );
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const o = y * W + x;
      const d = prof[o] as number;
      if (d === -Infinity) continue;
      let sombra = 0;
      for (const [dx, dy, mm] of passos) {
        const [a, b] = [x + dx, y + dy];
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        // Compara com o ponto oposto, para a curva da própria parede não contar como saliência.
        const [a2, b2] = [x - dx, y - dy];
        const oposto =
          a2 < 0 || b2 < 0 || a2 >= W || b2 >= H ? -Infinity : (prof[b2 * W + a2] as number);
        const ladeira = oposto === -Infinity ? 0 : Math.max(-mm, Math.min(mm * 3, d - oposto));
        const salto = (prof[b * W + a] as number) - d - ladeira;
        if (salto > 0.35) sombra += Math.min(1, salto / 1.6);
      }
      const f = 1 - Math.min(0.5, (sombra / passos.length) * 1.25);
      for (let k = 0; k < 3; k++) cores[o * 4 + k] = (cores[o * 4 + k] as number) * f;
    }
}

/** Projeção sem perspectiva: as medidas da imagem são proporcionais às da peça. */
export function desenhar(
  pecas: readonly { malha: Malha; cor: Cor; x?: number; z?: number; claridade?: number }[],
  { largura, altura, elevacao = 18, escalaPxPorMm, fundo }: OpcoesDesenho,
): Imagem {
  const S = 2; // desenha no dobro e reduz, para suavizar as bordas
  const W = largura * S;
  const H = altura * S;
  const e = (elevacao * Math.PI) / 180;
  const [se, ce] = [Math.sin(e), Math.cos(e)];
  const partes = pecas.map(({ malha, cor, x = 0, z = 0, claridade = 0.58 }) => {
    const { posicoes: p, normais } = superficie(malha);
    const tela = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
      const [px, py, pz] = [(p[i] as number) + x, p[i + 1] as number, (p[i + 2] as number) + z];
      tela[i] = px;
      tela[i + 1] = pz * ce + py * se;
      tela[i + 2] = -py * ce + pz * se; // maior = mais perto de quem olha
    }
    return { tela, normais, cor, claridade };
  });
  const lim = [Infinity, -Infinity, Infinity, -Infinity] as [number, number, number, number];
  for (const { tela } of partes)
    for (let i = 0; i < tela.length; i += 3) {
      lim[0] = Math.min(lim[0], tela[i] as number);
      lim[1] = Math.max(lim[1], tela[i] as number);
      lim[2] = Math.min(lim[2], tela[i + 1] as number);
      lim[3] = Math.max(lim[3], tela[i + 1] as number);
    }
  const esc =
    (escalaPxPorMm ?? 0) * S ||
    Math.min((W * 0.86) / (lim[1] - lim[0]), (H * 0.86) / (lim[3] - lim[2]));
  const cx = (lim[0] + lim[1]) / 2;
  const cy = (lim[2] + lim[3]) / 2;
  const prof = new Float32Array(W * H).fill(-Infinity);
  const cores = new Float32Array(W * H * 4);
  const luz = [-0.45, -0.62, 0.64];
  for (const { tela, normais, cor, claridade } of partes)
    for (let i = 0; i < tela.length; i += 9) {
      const X = [0, 3, 6].map((k) => ((tela[i + k] as number) - cx) * esc + W / 2) as number[];
      const Y = [1, 4, 7].map((k) => H / 2 - ((tela[i + k] as number) - cy) * esc) as number[];
      const [x0, x1, x2] = X as [number, number, number];
      const [y0, y1, y2] = Y as [number, number, number];
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (area >= 0) continue; // virado para trás
      const xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5));
      const xb = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - 0.5));
      const ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5));
      const yb = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
      for (let y = ya; y <= yb; y++)
        for (let x = xa; x <= xb; x++) {
          const [qx, qy] = [x + 0.5, y + 0.5];
          const b1 = ((qx - x0) * (y2 - y0) - (x2 - x0) * (qy - y0)) / area;
          const b2 = ((x1 - x0) * (qy - y0) - (qx - x0) * (y1 - y0)) / area;
          const b0 = 1 - b1 - b2;
          if (b0 < 0 || b1 < 0 || b2 < 0) continue;
          const d =
            b0 * (tela[i + 2] as number) +
            b1 * (tela[i + 5] as number) +
            b2 * (tela[i + 8] as number);
          const o = y * W + x;
          if (d <= (prof[o] as number)) continue;
          prof[o] = d;
          let claro = 0;
          for (let k = 0; k < 3; k++)
            claro +=
              (luz[k] as number) *
              (b0 * (normais[i + k] as number) +
                b1 * (normais[i + 3 + k] as number) +
                b2 * (normais[i + 6 + k] as number));
          const f = claridade + (1.08 - claridade) * Math.max(0, claro);
          for (let k = 0; k < 3; k++) cores[o * 4 + k] = Math.min(255, (cor[k] as number) * f);
          cores[o * 4 + 3] = 255;
        }
    }
  sombrear(cores, prof, W, H, esc);
  const rgba = new Uint8Array(largura * altura * 4);
  for (let y = 0; y < altura; y++)
    for (let x = 0; x < largura; x++) {
      const soma = [0, 0, 0, 0];
      for (let j = 0; j < S * S; j++) {
        const o = ((y * S + (j >> 1)) * W + x * S + (j & 1)) * 4;
        for (let k = 0; k < 4; k++) soma[k] = (soma[k] as number) + (cores[o + k] as number);
      }
      const cobertos = (soma[3] as number) / 255 || 1;
      const o = (y * largura + x) * 4;
      for (let k = 0; k < 3; k++) rgba[o + k] = (soma[k] as number) / cobertos;
      const opaco = (soma[3] as number) / (255 * S * S);
      if (fundo)
        for (let k = 0; k < 3; k++)
          rgba[o + k] = (rgba[o + k] as number) * opaco + (fundo[k] as number) * (1 - opaco);
      rgba[o + 3] = fundo ? 255 : opaco * 255;
    }
  return { largura, altura, rgba, pxPorMm: esc / S };
}

const TABELA_CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (d: Uint8Array) => {
  let c = 0xffffffff;
  for (const b of d) c = (TABELA_CRC[(c ^ b) & 255] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

export function codificarPNG({ largura, altura, rgba }: Imagem) {
  const linhas = new Uint8Array((largura * 4 + 1) * altura);
  for (let y = 0; y < altura; y++)
    linhas.set(rgba.subarray(y * largura * 4, (y + 1) * largura * 4), y * (largura * 4 + 1) + 1);
  const bloco = (tipo: string, dados: Uint8Array) => {
    const b = new Uint8Array(dados.length + 12);
    const dv = new DataView(b.buffer);
    dv.setUint32(0, dados.length);
    b.set(new TextEncoder().encode(tipo), 4);
    b.set(dados, 8);
    dv.setUint32(dados.length + 8, crc32(b.subarray(4, dados.length + 8)));
    return b;
  };
  const cab = new Uint8Array(13);
  const dv = new DataView(cab.buffer);
  dv.setUint32(0, largura);
  dv.setUint32(4, altura);
  cab.set([8, 6, 0, 0, 0], 8);
  const partes = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    bloco('IHDR', cab),
    bloco('IDAT', zlibSync(linhas)),
    bloco('IEND', new Uint8Array()),
  ];
  const png = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of partes) {
    png.set(p, o);
    o += p.length;
  }
  return png;
}
