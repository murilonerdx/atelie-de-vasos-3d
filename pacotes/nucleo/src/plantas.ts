// Plantas só para mostrar o vaso em uso. Nunca entram no arquivo de impressão.
import { type PLANTAS, sorteio } from '@atelie/contratos';
import type { Malha } from './motor.ts';
import { TAU } from './perfil.ts';

export type Planta = keyof typeof PLANTAS;
type V = [number, number, number];
const soma = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const vezes = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unidade = (a: V): V => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** Eixos com `z` na direção dada. */
function eixos(z: V) {
  const x = unidade(vezes(Math.abs(z[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1], z));
  return { x, y: vezes(z, x), z };
}

class Buque {
  private grupos = new Map<string, { v: number[]; t: number[] }>();
  private grupo(cor: string) {
    const g = this.grupos.get(cor) ?? { v: [], t: [] };
    this.grupos.set(cor, g);
    return g;
  }
  /** Tabela de pontos ligada em quadrados. */
  private pano(cor: string, linhas: V[][], fechar: boolean, avesso: boolean) {
    const { v, t } = this.grupo(cor);
    const n = (linhas[0] as V[]).length;
    for (const lado of avesso ? [1, -1] : [1]) {
      const inicio = v.length / 3;
      for (const l of linhas) for (const p of l) v.push(...p);
      for (let i = 0; i < linhas.length - 1; i++)
        for (let j = 0; j < (fechar ? n : n - 1); j++) {
          const [a, b] = [inicio + i * n + j, inicio + i * n + ((j + 1) % n)];
          const [c, d] = [b + n, a + n];
          t.push(...(lado > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
        }
    }
  }
  bola(cor: string, c: V, rx: number, rz = rx, eixo: V = [0, 0, 1]) {
    const { x, y, z } = eixos(unidade(eixo));
    const linhas = Array.from({ length: 11 }, (_, i) => {
      const f = -Math.PI / 2 + (i / 10) * Math.PI;
      return Array.from({ length: 16 }, (_, j): V => {
        const a = (j / 16) * TAU;
        const r = rx * Math.cos(f);
        return soma(soma(soma(c, x, r * Math.cos(a)), y, r * Math.sin(a)), z, rz * Math.sin(f));
      });
    });
    this.pano(cor, linhas, true, false);
  }
  /** Corpo roliço com gomos, para cactos e troncos. */
  gomo(cor: string, base: V, raio: (t: number) => number, alto: number, gomos = 0) {
    const linhas = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      return Array.from({ length: 72 }, (_, j): V => {
        const a = (j / 72) * TAU;
        const r = raio(t) * (gomos ? 0.86 + 0.14 * Math.abs(Math.cos((a * gomos) / 2)) : 1);
        return [base[0] + r * Math.cos(a), base[1] + r * Math.sin(a), base[2] + t * alto];
      });
    });
    this.pano(cor, linhas, true, false);
  }
  caule(cor: string, pontos: V[], r0: number, r1 = r0) {
    const linhas = pontos.map((p, i) => {
      const antes = pontos[Math.max(0, i - 1)] as V;
      const depois = pontos[Math.min(pontos.length - 1, i + 1)] as V;
      const { x, y } = eixos(unidade(soma(depois, antes, -1)));
      const r = r0 + ((r1 - r0) * i) / (pontos.length - 1);
      return Array.from({ length: 8 }, (_, j): V => {
        const a = (j / 8) * TAU;
        return soma(soma(p, x, r * Math.cos(a)), y, r * Math.sin(a));
      });
    });
    this.pano(cor, linhas, true, false);
  }
  /**
   * Folha ou pétala: sai de `o` na direção `dir`, com a face para `cima`, e se curva.
   * `curva` positiva cai na ponta; negativa sobe e abraça.
   */
  folha(
    cor: string,
    o: V,
    dir: V,
    cima: V,
    comp: number,
    larg: number,
    {
      curva = 0,
      calha = 0.25,
      cheia = 0.5,
    }: { curva?: number; calha?: number; cheia?: number } = {},
  ) {
    const d = unidade(dir);
    const lado = unidade(vezes(d, cima));
    const face = vezes(lado, d);
    const linhas = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const a = curva * t;
      const s = curva ? Math.sin(a) / curva : t;
      const c = curva ? (1 - Math.cos(a)) / curva : 0;
      const eixo = soma(soma(o, d, comp * s), face, -comp * c);
      const w = (larg / 2) * Math.sin(Math.PI * t ** (Math.log(0.5) / Math.log(cheia))) ** 0.75;
      return [-1, -0.5, 0, 0.5, 1].map(
        (u): V => soma(soma(eixo, lado, u * w), face, u * u * w * calha + (1 - u * u) * 0.05),
      );
    });
    this.pano(cor, linhas, false, true);
  }
  flor(
    cores: { petala: string; miolo: string },
    o: V,
    eixo: V,
    raio: number,
    petalas: number,
    { sobe = 0.25, larg = 2.4, curva = 0.5 }: { sobe?: number; larg?: number; curva?: number } = {},
  ) {
    const { x, y, z } = eixos(unidade(eixo));
    for (let i = 0; i < petalas; i++) {
      const a = (i / petalas) * TAU;
      const fora = soma(soma([0, 0, 0], x, Math.cos(a)), y, Math.sin(a));
      this.folha(
        cores.petala,
        soma(o, z, (i % 2) * raio * 0.03),
        soma(fora, z, sobe),
        z,
        raio,
        (raio * larg * 2) / petalas,
        { curva, cheia: 0.62 },
      );
    }
    this.bola(cores.miolo, soma(o, z, raio * 0.08), raio * 0.27, raio * 0.17, z);
  }
  pecas(): PecaColorida[] {
    return [...this.grupos].map(([cor, { v, t }]) => ({
      cor,
      malha: {
        vertices: new Float32Array(v),
        triangulos: new Uint32Array(t),
        volumeMm3: 0,
        furos: 0,
        corpos: 1,
        fechado: false,
      },
    }));
  }
}
export interface PecaColorida {
  cor: string;
  malha: Malha;
}

const VERDES = ['#4f8a4c', '#6aa35a', '#3c7446'];
const arco = (o: V, a: number, abre: number, alto: number, n = 9): V[] =>
  Array.from({ length: n }, (_, i): V => {
    const t = i / (n - 1);
    const r = abre * t ** 1.6;
    return [o[0] + r * Math.cos(a), o[1] + r * Math.sin(a), o[2] + alto * t];
  });

/** Terra e planta. `raio` é a boca do vaso por dentro, e o zero é a altura da terra. */
export function montarPlanta(planta: Planta, raio: number, semente = 1): PecaColorida[] {
  const b = new Buque();
  const a = sorteio(semente);
  // Boca estreita ainda leva uma planta que se veja, saindo para fora.
  const R = Math.min(Math.max(raio, 28), 62);
  b.gomo('#5a4332', [0, 0, -4], (t) => (t > 0.96 ? 0.01 : raio), 4.2);
  const dentro = (k: number): V => {
    const [g, r] = [a.entre(0, TAU), R * k * Math.sqrt(a.proximo())];
    return [r * Math.cos(g), r * Math.sin(g), 0];
  };
  const tufo = (n: number, comp: number, larg: number, cores = VERDES) => {
    for (let i = 0; i < n; i++) {
      const g = i * 2.4 + a.entre(-0.2, 0.2);
      const o: V = [R * 0.3 * Math.cos(g), R * 0.3 * Math.sin(g), 0];
      const sobe = a.entre(0.5, 1.3);
      const tamanho = comp * a.entre(0.75, 1.1);
      const dir: V = [Math.cos(g), Math.sin(g), sobe];
      b.folha(a.um(cores), o, dir, [0, 0, 1], tamanho, larg, { curva: 0.9 });
    }
  };
  const hastes = (
    n: number,
    alto: [number, number],
    por: (ponta: V, eixo: V, i: number) => void,
    r = 0.9,
  ) => {
    for (let i = 0; i < n; i++) {
      const g = i * 2.4 + a.entre(-0.3, 0.3);
      const longe = Math.sqrt((i + 0.4) / n);
      const o: V = [R * 0.4 * longe * Math.cos(g), R * 0.4 * longe * Math.sin(g), 0];
      const h = R * a.entre(...alto) * (1.12 - 0.35 * longe);
      const pontos = arco(o, g, R * 0.55 * longe, h);
      b.caule('#5c8f4e', pontos, r, r * 0.8);
      const ponta = pontos.at(-1) as V;
      por(ponta, unidade([Math.cos(g) * longe * 0.9, Math.sin(g) * longe * 0.9 - 0.45, 1]), i);
    }
  };

  if (planta === 'suculenta') {
    const n = 44;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const g = i * 2.39996;
      const cor = ['#5f8f6b', '#78a57d', '#93ba90', '#b4cfa6', '#dba7a4'][Math.floor(f * 4.99)];
      const o: V = [Math.cos(g) * R * 0.1, Math.sin(g) * R * 0.1, R * (0.04 + 0.3 * f)];
      const dir: V = [Math.cos(g), Math.sin(g), 0.12 + 2.1 * f * f];
      b.folha(cor as string, o, dir, [0, 0, 1], R * (0.86 - 0.52 * f), R * (0.38 - 0.2 * f), {
        curva: -0.55,
        calha: 0.5,
        cheia: 0.66,
      });
    }
  } else if (planta === 'margaridas') {
    tufo(20, R * 0.8, R * 0.24);
    hastes(11, [0.9, 1.35], (p, e, i) =>
      b.flor(
        { petala: i % 4 === 3 ? '#f9d8e2' : '#fdfbf4', miolo: '#eeb62c' },
        p,
        e,
        R * 0.31,
        13,
        { curva: 0.45, sobe: 0.2 },
      ),
    );
  } else if (planta === 'tulipas') {
    tufo(14, R * 1.25, R * 0.24, ['#5d9a5b', '#4b8752']);
    const cores = ['#e8506a', '#f08a3c', '#f5c33b', '#d94f8f'];
    hastes(9, [1.2, 1.65], (p, e, i) => {
      const { x, y, z } = eixos(e);
      for (let k = 0; k < 6; k++) {
        const g = (k / 6) * TAU;
        const fora = soma(soma([0, 0, 0], x, Math.cos(g)), y, Math.sin(g));
        b.folha(
          cores[i % cores.length] as string,
          soma(p, fora, R * 0.02),
          soma(fora, z, k % 2 ? 0.75 : 0.95),
          z,
          R * 0.44,
          R * 0.27,
          { curva: -0.95, calha: 0.5, cheia: 0.55 },
        );
      }
    });
  } else if (planta === 'lavanda') {
    tufo(26, R * 0.85, R * 0.08, ['#8aa883', '#73976f']);
    hastes(
      19,
      [1.3, 1.9],
      (p, e, i) => {
        for (let k = 0; k < 7; k++) {
          const r = R * 0.075 * Math.sin(((k + 1.6) / 8.6) * Math.PI);
          for (let q = 0; q < 5; q++) {
            const g = (q / 5) * TAU + k;
            const c = soma(p, e, (k - 5) * R * 0.075);
            const o: V = [c[0] + r * Math.cos(g), c[1] + r * Math.sin(g), c[2]];
            b.bola((i + k + q) % 3 ? '#8b6cc4' : '#a88bdb', o, R * 0.042, R * 0.055);
          }
        }
      },
      0.6,
    );
  } else if (planta === 'cacto') {
    const corpo = (c: V, r: number, alto: number) => {
      b.gomo(
        '#4f8f63',
        c,
        (t) => r * Math.max(0.02, Math.sin(Math.PI * (0.18 + 0.82 * t))) ** 0.55,
        alto,
        11,
      );
      const topo: V = [c[0], c[1], c[2] + alto * 0.985];
      b.flor({ petala: '#ee6f9b', miolo: '#f6cf57' }, topo, [0, -0.35, 1], r * 0.55, 9, {
        sobe: 0.8,
        curva: 0.3,
      });
    };
    corpo([-R * 0.16, R * 0.1, -1], R * 0.42, R * 1.35);
    corpo([R * 0.42, -R * 0.12, -1], R * 0.27, R * 0.72);
    corpo([-R * 0.44, -R * 0.42, -1], R * 0.2, R * 0.42);
    for (let i = 0; i < 26; i++)
      b.bola(a.um(['#cfc4b2', '#b7a993', '#e4dccd']), dentro(0.92), a.entre(1.6, 3.2), 1.6);
  } else if (planta === 'rosinhas') {
    tufo(26, R * 0.75, R * 0.3, ['#3f7546', '#4f8a4c', '#2f6340']);
    const cores = ['#d8385e', '#f2a0b5', '#f7e3dc'];
    hastes(9, [0.75, 1.15], (p, e, i) => {
      const { x, y, z } = eixos(e);
      const cor = cores[i % cores.length] as string;
      for (let k = 0; k < 15; k++) {
        const f = k / 14;
        const g = k * 2.4;
        const fora = soma(soma([0, 0, 0], x, Math.cos(g)), y, Math.sin(g));
        const o = soma(p, fora, R * 0.012);
        b.folha(
          cor,
          o,
          soma(fora, z, 0.35 + 2.6 * f),
          z,
          R * (0.29 - 0.08 * f),
          R * (0.27 - 0.13 * f),
          {
            curva: -0.8 + 0.5 * (1 - f),
            calha: 0.55,
            cheia: 0.7,
          },
        );
      }
    });
  } else if (planta === 'folhagem') {
    const n = 17;
    for (let i = 0; i < n; i++) {
      const g = i * 2.4;
      const f = i / (n - 1);
      const h = R * (1.55 - 1.1 * f);
      const pontos = arco([0, 0, 0], g, R * (0.25 + 0.55 * f), h);
      b.caule('#6c9c57', pontos, 0.9, 0.6);
      const dir: V = [Math.cos(g), Math.sin(g), 0.25];
      const cor = ['#2f6b45', '#3f7f50', '#4f925a'][i % 3] as string;
      b.folha(cor, pontos.at(-1) as V, dir, [0, 0, 1], R * 0.78, R * 0.5, {
        curva: 0.95,
        cheia: 0.38,
      });
    }
  } else {
    for (let i = 0; i < 15; i++) {
      const g = i * 2.4;
      const r = R * 0.5 * Math.sqrt(i / 15);
      const o: V = [r * Math.cos(g), r * Math.sin(g), -1];
      const dir: V = [Math.cos(g) * 0.17, Math.sin(g) * 0.17, 1];
      const alto = R * a.entre(1.2, 2.1);
      const face: V = [Math.cos(g + 1), Math.sin(g + 1) - 1.2, 0];
      b.folha('#d9cf73', o, dir, face, alto, R * 0.25, { curva: 0.12, cheia: 0.36 });
      const frente = soma(o, unidade(face), 0.35);
      b.folha('#3f7a52', frente, dir, face, alto * 0.985, R * 0.17, { curva: 0.12, cheia: 0.36 });
    }
  }
  return b.pecas();
}
