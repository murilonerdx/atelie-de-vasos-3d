// Formas livres. O vaso certinho é moldado inteiro, por dentro e por fora, então a cavidade
// acompanha a parede. A base fica redonda e plana, para assentar na mesa e no pratinho.
import { type Forma, sorteio, type Vaso } from '@atelie/contratos';
import { raioNominal, TAU } from './perfil.ts';

type Mover = (v: [number, number, number]) => void;
interface Molde {
  /** Multiplica o raio. */
  raio?: (t: number, a: number) => number;
  /** Desloca o centro, em mm. */
  eixo?: (t: number) => [number, number];
  /** Altura final da boca naquela direção, em relação à pedida. Nunca passa de 1. */
  boca?: (a: number) => number;
}

/** Formas com quinas ou dobras, que pedem mais pontos na malha. */
export const FINAS: Forma[] = ['pedra', 'tecido', 'caracol', 'amassada', 'chama', 'petalas'];

const suave = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
/** Zero na base e um dali para cima. */
const solta = (t: number, ate = 0.35) => suave(t / ate);

/**
 * Pedra lapidada: uma malha grossa de triângulos em volta do vaso, com pontos sorteados.
 * Em cada altura, o corte é um polígono; o raio é onde a direção cruza o lado dele.
 */
function lapidar(p: Vaso, semente: number, k: number) {
  const s = sorteio(semente);
  const N = 6;
  const fileiras = [0, 0.3, 0.64, 1].map((t, j) => ({
    t,
    pontos: Array.from({ length: N }, (_, i) => {
      const a = ((i + (j % 2) / 2 + s.entre(-0.16, 0.16)) / N) * TAU;
      const r = raioNominal(p, t) * (1.07 + s.entre(-0.1, 0.1) * k);
      return [r * Math.cos(a), r * Math.sin(a)] as const;
    }),
  }));
  type Fileira = (typeof fileiras)[number];
  const corte = (t: number) => {
    const j = Math.max(
      1,
      fileiras.findIndex((f) => f.t >= t),
    );
    const [baixo, cima] = [fileiras[j - 1] as Fileira, fileiras[j] as Fileira];
    const f = (t - baixo.t) / (cima.t - baixo.t);
    const impar = (j - 1) % 2;
    return Array.from({ length: N * 2 }, (_, n) => {
      const i = n >> 1;
      const [b, c] = impar ? [i, i + (n % 2)] : [i + (n % 2), i];
      const [q, u] = [baixo.pontos[b % N], cima.pontos[c % N]] as [
        readonly [number, number],
        readonly [number, number],
      ];
      return [q[0] + (u[0] - q[0]) * f, q[1] + (u[1] - q[1]) * f] as const;
    });
  };
  const cortes = new Map<number, ReturnType<typeof corte>>();
  return (t: number, a: number) => {
    const chave = Math.round(t * 2000) / 2000;
    const lados = cortes.get(chave) ?? corte(chave);
    cortes.set(chave, lados);
    const [c, d] = [Math.cos(a), Math.sin(a)];
    for (let i = 0; i < lados.length; i++) {
      const q = lados[i] as readonly [number, number];
      const u = lados[(i + 1) % lados.length] as readonly [number, number];
      // De que lado da direção cada ponta está.
      const [m, n] = [c * q[1] - d * q[0], c * u[1] - d * u[0]];
      if (m > 1e-9 || n < 0 || n - m < 1e-9) continue;
      const f = -m / (n - m);
      const r = (q[0] + (u[0] - q[0]) * f) * c + (q[1] + (u[1] - q[1]) * f) * d;
      if (r > 0) return r / raioNominal(p, t);
    }
    return 1;
  };
}

/** Ondulação sem repetição, contínua na volta toda. */
function irregular(semente: number) {
  const s = sorteio(semente);
  const ondas = [2, 3, 3, 5, 7].map((n) => ({
    n,
    fase: s.entre(0, TAU),
    sobe: s.entre(-4.5, 4.5),
    peso: 1 / n ** 0.8,
  }));
  const total = ondas.reduce((x, o) => x + o.peso, 0);
  return (t: number, a: number) =>
    ondas.reduce((x, o) => x + o.peso * Math.sin(o.n * a + o.fase + o.sobe * t), 0) / total;
}

function moldeDe(p: Vaso): Molde | null {
  const { tipo, forca: k, sorteio: semente } = p.forma;
  const H = p.alturaMm;
  const giro = (semente % 12) * (TAU / 12);
  switch (tipo) {
    case 'certinha':
      return null;
    case 'curva':
      return {
        eixo: (t) => [H * 0.085 * k * Math.sin(TAU * t) * solta(t, 0.3), 0],
        raio: (t) => 1 + 0.05 * k * Math.sin(TAU * 1.5 * t) * solta(t),
      };
    case 'inclinada':
      return {
        eixo: (t) => [H * 0.2 * k * t ** 1.6, 0],
        boca: (a) => 1 - 0.09 * k * (1 + Math.cos(a)),
      };
    case 'amassada': {
      const onda = irregular(semente);
      return {
        raio: (t, a) => 1 + 0.3 * k * onda(t, a) * solta(t),
        boca: (a) => 0.94 + 0.06 * k * onda(3, a),
      };
    }
    case 'pedra': {
      const corte = lapidar(p, semente, k);
      return { raio: (t, a) => 1 + (corte(t, a) - 1) * solta(t, 0.1) };
    }
    case 'tecido': {
      const s = sorteio(semente);
      const [f1, f2] = [s.entre(0, TAU), s.entre(0, TAU)];
      return {
        raio: (t, a) => {
          const dobra = Math.sin(9 * a + 1.3 * Math.sin(2 * a + f1) + 0.7 * t);
          return 1 + 0.13 * k * dobra * suave(t) ** 0.8 * (1 + 0.35 * Math.sin(3 * a + f2));
        },
        boca: (a) => 0.94 + 0.05 * k * Math.sin(3 * a + f2),
      };
    }
    case 'caracol':
      return {
        raio: (t, a) => {
          // Cresce ao longo da volta e fecha em um degrau macio, que gira conforme sobe.
          const u = ((((a - giro - t * 1.5) / TAU) % 1) + 1) % 1;
          const passo = u < 0.82 ? u / 0.82 : 1 - suave((u - 0.82) / 0.18);
          return 1 + 0.4 * k * (passo - 0.55) * solta(t, 0.5);
        },
      };
    case 'chama':
      return {
        raio: (t, a) =>
          1 + 0.17 * k * Math.sin(5 * a + 2.6 * t * t + giro) * solta(t, 0.7) * (0.6 + 0.4 * t),
        boca: (a) => 0.87 + 0.13 * Math.min(1, k) * Math.sin(5 * a + 2.6 + giro),
      };
    case 'derretida': {
      const onda = irregular(semente);
      return {
        eixo: (t) => [H * 0.06 * k * Math.sin(Math.PI * t) * t, 0],
        raio: (t, a) => 1 + 0.13 * k * onda(t * 0.4, a) * Math.sin(Math.PI * Math.min(1, t * 1.05)),
        boca: (a) => 0.85 + 0.15 * Math.min(1, k) * onda(0, a + 1),
      };
    }
    case 'cascata':
      return { boca: (a) => 1 - 0.2 * k * suave((1 + Math.cos(a - giro)) / 2) };
    case 'abobora':
      return {
        raio: (t, a) =>
          1 -
          0.17 *
            k *
            (1 - Math.sqrt(Math.cos(4.5 * a + giro) ** 2 + 0.01)) *
            solta(t, 0.4) *
            (1 - 0.4 * t),
      };
    case 'petalas':
      return {
        raio: (t, a) => 1 + 0.12 * k * (2 * Math.abs(Math.cos(3 * a + giro)) ** 0.8 - 1) * t,
        boca: (a) => 1 - 0.2 * k * (1 - Math.sqrt(Math.cos(3 * a + giro) ** 2 + 0.01)),
      };
  }
}

/** Move cada ponto do vaso pronto. Corpo inteiro continua certinho: o vaso é a cabeça dele. */
export function moldarVaso(p: Vaso): Mover | null {
  const molde = p.corpo === 'nenhum' ? moldeDe(p) : null;
  if (!molde) return null;
  const { raio, eixo, boca } = molde;
  const H = p.alturaMm;
  return (v) => {
    const [x, y, z] = v;
    const t = Math.min(1, Math.max(0, z / H));
    const a = Math.atan2(y, x);
    const k = raio ? raio(t, a) : 1;
    const [dx, dy] = eixo ? eixo(t) : [0, 0];
    v[0] = x * k + dx;
    v[1] = y * k + dy;
    // Só a metade de cima estica: o fundo mantém a espessura.
    if (boca) v[2] = z + H * (Math.min(1, boca(a)) - 1) * t ** 2.2;
  };
}

/** Para medir a parede: onde é a borda de cima e por onde passa o centro. */
export function referenciaDaForma(p: Vaso) {
  const molde = p.corpo === 'nenhum' ? moldeDe(p) : null;
  if (!molde) return null;
  const [bx, by] = molde.eixo?.(1) ?? [0, 0];
  return {
    naBoca: (x: number, y: number, z: number) =>
      Math.abs(z - p.alturaMm * Math.min(1, molde.boca?.(Math.atan2(y - by, x - bx)) ?? 1)) < 0.02,
    centro: (z: number): [number, number] =>
      molde.eixo?.(Math.min(1, Math.max(0, z / p.alturaMm))) ?? [0, 0],
  };
}

/** Onde a boca foi parar, para a planta das fotos ficar no lugar. */
export function bocaDaForma(p: Vaso) {
  const molde = p.corpo === 'nenhum' ? moldeDe(p) : null;
  const angulos = Array.from({ length: 72 }, (_, i) => (i / 72) * TAU);
  const menor = (f?: (a: number) => number) => (f ? Math.min(1, ...angulos.map(f)) : 1);
  return {
    x: molde?.eixo?.(0.9)[0] ?? 0,
    raio: menor(molde?.raio && ((a) => molde.raio?.(0.9, a) ?? 1)),
    altura: menor(molde?.boca),
  };
}

/** Quanto o peso sai do centro da base, sobre a largura do vaso. */
export function desvioDoPeso(p: Vaso) {
  const eixo = moldeDe(p)?.eixo;
  if (!eixo) return 0;
  let [soma, area, maior] = [0, 0, 0];
  for (let i = 0; i <= 40; i++) {
    const r = raioNominal(p, i / 40);
    soma += eixo(i / 40)[0] * r * r;
    area += r * r;
    maior = Math.max(maior, r);
  }
  return Math.abs(soma / area) / maior;
}
