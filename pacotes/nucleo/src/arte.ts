// Artes que cobrem a volta toda do vaso. Cada estilo preenche um mapa de alturas (0 a 1) sobre a
// parede aberta em um plano; a última etapa cria rampas embaixo do que salta, para nada ficar no ar.
import {
  type EstiloArte,
  type Foto,
  type Mistura,
  PECAS_DA_BORDA,
  type Sorteio,
  sorteio,
  type Vaso,
} from '@atelie/contratos';
import { contorno, profundidadeDaArte, raioNominal, TAU } from './perfil.ts';

interface Tela {
  /** Volta do vaso e altura, em mm. */
  C: number;
  H: number;
  nx: number;
  nz: number;
  h: Float32Array;
  /** Tamanho do desenho, em mm. */
  s: number;
  acaso: Sorteio;
}
type P = readonly [number, number];

const limitar = (x: number) => Math.min(1, Math.max(0, x));
const suave = (x: number) => {
  const t = limitar(x);
  return t * t * (3 - 2 * t);
};
const cupula = (u: number) => (u >= 1 ? 0 : Math.sqrt(1 - u * u));

/** Aplica `f` nos pontos perto de (x, z), dando a volta no vaso. Fica o mais alto. */
function carimbar(t: Tela, x: number, z: number, r: number, f: (dx: number, dz: number) => number) {
  const [px, pz] = [t.C / t.nx, t.H / t.nz];
  const largo = Math.min(Math.floor(t.nx / 2), Math.ceil(r / px));
  const i0 = Math.round(x / px);
  for (let j = Math.max(0, Math.ceil((z - r) / pz)); j <= Math.min(t.nz, (z + r) / pz); j++)
    for (let i = i0 - largo; i <= i0 + largo; i++) {
      const v = f(i * px - x, j * pz - z);
      const o = j * t.nx + (((i % t.nx) + t.nx) % t.nx);
      if (v > (t.h[o] as number)) t.h[o] = Math.min(1, v);
    }
}

function preencher(t: Tela, f: (x: number, z: number) => number) {
  for (let j = 0; j <= t.nz; j++)
    for (let i = 0; i < t.nx; i++)
      t.h[j * t.nx + i] = limitar(f((i * t.C) / t.nx, (j * t.H) / t.nz));
}

/** Traço arredondado de `a` a `b`, que pode afinar. */
function traco(t: Tela, a: P, b: P, ra: number, rb: number, alto = 1) {
  const [vx, vz] = [b[0] - a[0], b[1] - a[1]];
  const l2 = vx * vx + vz * vz || 1;
  const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  carimbar(t, mx, mz, Math.sqrt(l2) / 2 + Math.max(ra, rb), (dx, dz) => {
    const [x, z] = [mx + dx - a[0], mz + dz - a[1]];
    const k = limitar((x * vx + z * vz) / l2);
    const r = ra + (rb - ra) * k;
    return alto * cupula(Math.hypot(x - vx * k, z - vz * k) / r);
  });
}

/** Folha com nervura, nascendo em (x, z) e apontando para `ang`. */
function folha(t: Tela, x: number, z: number, ang: number, comp: number, larg: number, alto = 0.9) {
  const [c, s] = [Math.cos(ang), Math.sin(ang)];
  carimbar(t, x + (c * comp) / 2, z + (s * comp) / 2, comp / 2 + larg / 2, (dx, dz) => {
    const u = (dx * c + dz * s) / (comp / 2);
    if (Math.abs(u) >= 1) return 0;
    const v = Math.abs(dz * c - dx * s) / ((larg / 2) * (1 - u * u) ** 0.8);
    if (v >= 1) return 0;
    return alto * (0.45 + 0.55 * suave(v / 0.45)) * suave((1 - v) / 0.35);
  });
}

function flor(t: Tela, x: number, z: number, r: number, petalas: number, giro: number) {
  carimbar(t, x, z, r, (dx, dz) => {
    const d = Math.hypot(dx, dz) / r;
    if (d >= 1) return 0;
    if (d < 0.27) return 0.65 + 0.35 * cupula(d / 0.27);
    const a = Math.atan2(dz, dx) + giro;
    const lobo = Math.abs(Math.cos((a * petalas) / 2));
    const borda = 0.52 + 0.48 * lobo ** 0.6;
    return d > borda
      ? 0
      : (0.35 + 0.5 * lobo) * suave((borda - d) / 0.16) * suave((d - 0.27) / 0.08);
  });
}

/** Pontos espalhados sem encostar um no outro. */
function espalhar(t: Tela, rMin: number, rMax: number, folga: number, tentativas = 1400) {
  const pontos: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < tentativas; i++) {
    const [x, z] = [t.acaso.entre(0, t.C), t.acaso.entre(0, t.H)];
    let livre = rMax;
    for (const p of pontos) {
      const dx = Math.abs(x - p.x);
      livre = Math.min(livre, Math.hypot(Math.min(dx, t.C - dx), z - p.z) - p.r - folga);
      if (livre < rMin) break;
    }
    if (livre >= rMin) pontos.push({ x, z, r: livre });
  }
  return pontos;
}

/** Células irregulares: devolve a distância até a divisa e a célula em que o ponto está. */
function celulas(t: Tela, s: number) {
  const cols = Math.max(4, Math.round(t.C / s));
  const lado = t.C / cols;
  const linhas = Math.ceil(t.H / lado) + 2;
  const centros = Array.from({ length: cols * linhas }, () => [
    t.acaso.entre(0.12, 0.88),
    t.acaso.entre(0.12, 0.88),
    t.acaso.proximo(),
    t.acaso.entre(0, TAU),
  ]) as [number, number, number, number][];
  return (x: number, z: number) => {
    const [cx, cz] = [Math.floor(x / lado), Math.floor(z / lado) + 1];
    let [d1, d2] = [Infinity, Infinity];
    let perto = { dx: 0, dz: 0, sorte: 0, giro: 0 };
    let outro = [0, 0];
    for (let b = Math.max(0, cz - 2); b <= Math.min(linhas - 1, cz + 2); b++)
      for (let a = cx - 2; a <= cx + 2; a++) {
        const c = centros[b * cols + (((a % cols) + cols) % cols)] as [
          number,
          number,
          number,
          number,
        ];
        const [dx, dz] = [x - (a + c[0]) * lado, z - (b - 1 + c[1]) * lado];
        const d = dx * dx + dz * dz;
        if (d < d1) {
          d2 = d1;
          outro = [perto.dx, perto.dz];
          d1 = d;
          perto = { dx, dz, sorte: c[2], giro: c[3] };
        } else if (d < d2) {
          d2 = d;
          outro = [dx, dz];
        }
      }
    const entre = Math.hypot(perto.dx - (outro[0] as number), perto.dz - (outro[1] as number)) || 1;
    return { ...perto, divisa: (d2 - d1) / (2 * entre), lado };
  };
}

/** Relevo suave e contínuo, que emenda ao dar a volta. */
function nuvem(t: Tela, s: number) {
  const cols = Math.max(3, Math.round(t.C / s));
  const lado = t.C / cols;
  const linhas = Math.ceil(t.H / lado) + 3;
  const v = Array.from({ length: cols * linhas }, () => t.acaso.proximo());
  const em = (a: number, b: number) =>
    v[Math.min(linhas - 1, b) * cols + (((a % cols) + cols) % cols)] as number;
  return (x: number, z: number) => {
    const [a, b] = [Math.floor(x / lado), Math.floor(z / lado)];
    const [u, w] = [suave(x / lado - a), suave(z / lado - b)];
    return (
      (em(a, b) * (1 - u) + em(a + 1, b) * u) * (1 - w) +
      (em(a, b + 1) * (1 - u) + em(a + 1, b + 1) * u) * w
    );
  };
}

const ESTILOS: Record<EstiloArte, (t: Tela) => void> = {
  ramos: (t) => {
    const { s, acaso } = t;
    const n = Math.max(3, Math.round(t.C / (s * 1.45)));
    const largura = t.C / n;
    for (let k = 0; k < n; k++) {
      const fase = acaso.entre(0, TAU);
      const onda = acaso.entre(0.1, 0.17) * largura;
      const passo = s * 0.34;
      const x = (z: number) => (k + 0.5) * largura + onda * Math.sin((z / (s * 2.1)) * TAU + fase);
      const fim = t.H - s * acaso.entre(0.15, 0.7);
      for (let z = 0, i = 0; z < fim; z += passo, i++) {
        const [a, b]: [P, P] = [
          [x(z), z],
          [x(z + passo), z + passo],
        ];
        traco(t, a, b, 1.3, 1.2);
        if (i === 0) continue;
        const ang = Math.atan2(passo, b[0] - a[0]);
        const lado = i % 2 ? 1 : -1;
        const comp = largura * acaso.entre(0.34, 0.44);
        if (acaso.chance(0.14)) {
          const ponta: P = [a[0] - lado * comp * 0.75, z + comp * 0.6];
          traco(t, a, ponta, 0.9, 0.9, 0.8);
          flor(t, ...ponta, comp * 0.42, 5, fase);
        } else folha(t, ...a, ang - lado * acaso.entre(0.75, 1), comp, comp * 0.52);
      }
      flor(t, x(fim), fim, s * 0.32, Math.round(acaso.entre(5, 7)), fase);
    }
  },
  flores: (t) => {
    for (const { x, z, r } of espalhar(t, t.s * 0.16, t.s * 0.62, 0.7))
      if (r > t.s * 0.26)
        flor(t, x, z, r, Math.round(t.acaso.entre(5, 8.4)), t.acaso.entre(0, TAU));
      else carimbar(t, x, z, r * 0.6, (dx, dz) => 0.7 * cupula(Math.hypot(dx, dz) / (r * 0.6)));
  },
  coral: (t) => {
    // Cada galho cresce na direção dos pontos livres mais próximos, então nunca se cruza.
    const { s, acaso } = t;
    const dar = (dx: number) => dx - t.C * Math.round(dx / t.C);
    let livres = espalhar(t, s * 0.13, s * 0.16, 0, 1600);
    const passo = s * 0.13;
    const nos: { x: number; z: number; pai: number; peso: number }[] = [];
    const n = Math.max(3, Math.round(t.C / (s * 2)));
    for (let i = 0; i < n; i++)
      nos.push({ x: ((i + acaso.entre(0.2, 0.8)) * t.C) / n, z: 0, pai: -1, peso: 0 });
    for (let volta = 0; volta < 260 && livres.length > 0; volta++) {
      const puxa = new Map<number, [number, number]>();
      for (const q of livres) {
        let [perto, menor] = [-1, Infinity];
        nos.forEach((o, i) => {
          const d = dar(q.x - o.x) ** 2 + (q.z - o.z) ** 2;
          if (d < menor) [perto, menor] = [i, d];
        });
        const o = nos[perto] as (typeof nos)[number];
        const d = Math.sqrt(menor) || 1;
        const soma = puxa.get(perto) ?? [0, 0];
        puxa.set(perto, [soma[0] + dar(q.x - o.x) / d, soma[1] + (q.z - o.z) / d]);
      }
      for (const [i, [dx, dz]] of puxa) {
        const o = nos[i] as (typeof nos)[number];
        const d = Math.hypot(dx, dz + 0.3) || 1;
        nos.push({ x: o.x + (dx / d) * passo, z: o.z + ((dz + 0.3) / d) * passo, pai: i, peso: 0 });
      }
      const novos = nos.slice(-puxa.size);
      livres = livres.filter((q) =>
        novos.every((o) => Math.hypot(dar(q.x - o.x), q.z - o.z) > passo * 1.6),
      );
    }
    for (let i = nos.length - 1; i >= 0; i--) {
      const o = nos[i] as (typeof nos)[number];
      const ponta = o.peso === 0;
      o.peso = Math.max(1, o.peso);
      const pai = nos[o.pai];
      if (!pai) continue;
      pai.peso += o.peso;
      const r = Math.min(s * 0.16, 1.05 * o.peso ** 0.28);
      traco(t, [pai.x, pai.z], [o.x, o.z], r, r);
      if (ponta) carimbar(t, o.x, o.z, 1.7, (dx, dz) => cupula(Math.hypot(dx, dz) / 1.7));
    }
  },
  mosaico: (t) => {
    const em = celulas(t, t.s * 0.62);
    preencher(t, (x, z) => {
      const c = em(x, z);
      return (0.6 + 0.4 * c.sorte) * suave((c.divisa - 0.5) / (t.s * 0.09));
    });
  },
  vitral: (t) => {
    const em = celulas(t, t.s);
    preencher(t, (x, z) => 1 - suave((em(x, z).divisa - 0.5) / 1.5));
  },
  cristais: (t) => {
    const em = celulas(t, t.s * 0.8);
    preencher(t, (x, z) => {
      const c = em(x, z);
      const inclina = (c.dx * Math.cos(c.giro) + c.dz * Math.sin(c.giro)) / c.lado;
      return 0.25 + 0.45 * c.sorte + 0.6 * inclina;
    });
  },
  bolhas: (t) => {
    for (const { x, z, r } of espalhar(t, 1.4, t.s * 0.55, 0.5, 2600))
      if (r > t.s * 0.3 && t.acaso.chance(0.45))
        carimbar(t, x, z, r, (dx, dz) => {
          const d = Math.hypot(dx, dz) / r;
          return Math.max(cupula(Math.abs(d - 0.82) / 0.18), 0.8 * cupula(d / 0.42));
        });
      else carimbar(t, x, z, r, (dx, dz) => cupula(Math.hypot(dx, dz) / r));
  },
  ondas: (t) => {
    const cols = Math.max(5, Math.round(t.C / (t.s * 1.25)));
    const l = t.C / cols;
    const alto = l * 0.27;
    preencher(t, (x, z) => {
      // A fileira de baixo passa na frente da de cima.
      for (let j = Math.floor((z - l / 2) / alto) - 1; j <= Math.ceil(z / alto) + 1; j++) {
        const dx = ((((x / l + (j % 2 ? 0.5 : 0)) % 1) + 1) % 1) - 0.5;
        const d = Math.hypot(dx * l, z - j * alto) / (l / 2);
        if (d < 1 && z >= j * alto - l) {
          const anel = (d * 3) % 1;
          return d < 1 / 3 ? suave((1 - anel) / 0.3) : suave(anel / 0.3) * suave((1 - anel) / 0.3);
        }
      }
      return 0;
    });
  },
  escamas: (t) => {
    const cols = Math.max(6, Math.round(t.C / (t.s * 0.7)));
    const l = t.C / cols;
    const alto = l * 0.62;
    preencher(t, (x, z) => {
      for (let j = Math.floor(z / alto) - 2; j <= Math.ceil(z / alto) + 1; j++) {
        const u = Math.abs(((((x / l + (j & 1 ? 0.5 : 0)) % 1) + 1) % 1) - 0.5) * 2;
        const ponta = alto * 1.55 * (1 - u ** 2.2) ** 0.7;
        const dz = z - j * alto;
        if (dz >= 0 && dz <= ponta) return 0.25 + 0.75 * (dz / (alto * 1.55)) * (1 - 0.35 * u);
      }
      return 0;
    });
  },
  labirinto: (t) => {
    const cols = Math.max(6, Math.round(t.C / (t.s * 0.62)));
    const l = t.C / cols;
    const linhas = Math.ceil(t.H / l) + 1;
    const vira = Array.from({ length: cols * linhas }, () => t.acaso.chance(0.5));
    preencher(t, (x, z) => {
      const [a, b] = [Math.floor(x / l) % cols, Math.floor(z / l)];
      let u = x / l - Math.floor(x / l);
      const w = z / l - b;
      if (vira[b * cols + a]) u = 1 - u;
      const d = Math.min(
        Math.abs(Math.hypot(u, w) - 0.5),
        Math.abs(Math.hypot(1 - u, 1 - w) - 0.5),
      );
      return suave((0.235 - d) / 0.1);
    });
  },
  trancado: (t) => {
    const cols = Math.max(8, 2 * Math.round(t.C / (t.s * 0.9)));
    const l = t.C / cols;
    preencher(t, (x, z) => {
      const [a, b] = [Math.floor(x / l), Math.floor(z / l)];
      const [u, w] = [(x / l - a) * 2 - 1, (z / l - b) * 2 - 1];
      const [longo, curto] = (a + b) % 2 ? [u, w] : [w, u];
      return cupula(Math.abs(curto) / 0.9) * (0.35 + 0.65 * Math.cos((longo * Math.PI) / 2.2));
    });
  },
  topografia: (t) => {
    const [g, f] = [nuvem(t, t.s * 1.7), nuvem(t, t.s * 0.85)];
    preencher(t, (x, z) => {
      const v = (g(x, z) * 0.82 + f(x, z) * 0.18) * 6.5;
      return suave(0.5 + 0.8 * Math.cos(v * TAU));
    });
  },
  constelacao: (t) => {
    const pontos = espalhar(t, t.s * 0.32, t.s * 0.5, 0.5, 700);
    const perto = (p: (typeof pontos)[number]) =>
      pontos
        .filter((q) => q !== p)
        .map((q) => {
          let dx = q.x - p.x;
          if (dx > t.C / 2) dx -= t.C;
          if (dx < -t.C / 2) dx += t.C;
          return { dx, dz: q.z - p.z, d: Math.hypot(dx, q.z - p.z) };
        })
        .sort((a, b) => a.d - b.d);
    for (const p of pontos) {
      for (const { dx, dz } of perto(p).slice(0, t.acaso.chance(0.4) ? 2 : 1))
        traco(t, [p.x, p.z], [p.x + dx, p.z + dz], 1.05, 1.05, 0.55);
      const r = t.s * t.acaso.entre(0.13, 0.3);
      const pontas = r > t.s * 0.22 ? 8 : 4;
      const giro = t.acaso.entre(0, TAU);
      carimbar(t, p.x, p.z, r, (dx, dz) => {
        const a = Math.atan2(dz, dx) + giro;
        const borda = r * (0.36 + 0.64 * Math.abs(Math.cos((a * pontas) / 2)) ** 5);
        const d = Math.hypot(dx, dz);
        return d > borda ? 0 : suave((borda - d) / (r * 0.3));
      });
    }
  },
  redemoinhos: (t) => {
    const centros = espalhar(t, t.s * 0.6, t.s * 1.05, 0, 260).map((c) => ({
      ...c,
      lado: t.acaso.chance(0.5) ? 1 : -1,
      fase: t.acaso.entre(0, TAU),
    }));
    const g = nuvem(t, t.s * 1.6);
    const passo = Math.max(3.4, t.s * 0.23);
    preencher(t, (x, z) => {
      let melhor = { d: Infinity, v: 0 };
      for (const c of centros) {
        let dx = x - c.x;
        if (dx > t.C / 2) dx -= t.C;
        if (dx < -t.C / 2) dx += t.C;
        const d = Math.hypot(dx, z - c.z);
        const k = d / c.r;
        if (k < melhor.d)
          melhor = { d: k, v: (d / passo) * TAU + c.lado * Math.atan2(z - c.z, dx) * 2 + c.fase };
      }
      const fundo = ((z + g(x, z) * t.s * 1.5) / passo) * TAU;
      const mistura = suave((melhor.d - 0.95) / 0.15);
      const onda = (v: number) => suave(0.5 + 0.75 * Math.cos(v));
      return onda(melhor.v) * (1 - mistura) + onda(fundo) * mistura;
    });
  },
  areia: (t) => {
    const g = nuvem(t, t.s * 2.2);
    const passo = Math.max(3.6, t.s * 0.26);
    const n = Math.round(t.C / passo);
    preencher(t, (x, z) => suave(0.5 + 0.7 * Math.cos((x / t.C) * n * TAU + g(x, z) * 17)));
  },
  penas: (t) => {
    const cols = Math.max(6, Math.round(t.C / (t.s * 0.72)));
    const l = t.C / cols;
    const alto = l * 0.95;
    preencher(t, (x, z) => {
      for (let j = Math.floor(z / alto) - 2; j <= Math.ceil(z / alto) + 1; j++) {
        const u = ((((x / l + (j & 1 ? 0.5 : 0)) % 1) + 1) % 1) * 2 - 1;
        const dz = (z - j * alto) / (alto * 1.9);
        if (dz < 0 || dz > (1 - Math.abs(u) ** 1.7) ** 0.75) continue;
        const nervura = 1 - suave((Math.abs(u) * l) / 2 - 0.6);
        const risco = 0.5 + 0.5 * Math.cos((dz * 2.1 - Math.abs(u) * 0.55) * 5 * TAU);
        return 0.2 + 0.4 * dz + Math.max(0.4 * nervura, 0.3 * risco);
      }
      return 0;
    });
  },
  colmeia: (t) => {
    const cols = Math.max(6, Math.round(t.C / (t.s * 0.6)));
    const l = t.C / cols;
    const alto = l * Math.sqrt(3);
    const altura = nuvem(t, t.s * 0.5);
    preencher(t, (x, z) => {
      const perto = (mx: number, mz: number) => {
        const cx = (Math.round(x / l - mx) + mx) * l;
        const cz = (Math.round(z / alto - mz) + mz) * alto;
        return { cx, cz, dx: Math.abs(x - cx), dz: Math.abs(z - cz) };
      };
      const [a, b] = [perto(0, 0), perto(0.5, 0.5)];
      const c = a.dx ** 2 + a.dz ** 2 < b.dx ** 2 + b.dz ** 2 ? a : b;
      const borda = l / 2 - Math.max(c.dx, c.dx / 2 + (c.dz * Math.sqrt(3)) / 2);
      const nivel = 0.35 + 0.65 * suave(altura(((c.cx % t.C) + t.C) % t.C, Math.max(0, c.cz)));
      return nivel * suave((borda - 0.4) / 1.1);
    });
  },
  quadradinhos: (t) => {
    const cols = Math.max(8, Math.round(t.C / (t.s * 0.38)));
    const l = t.C / cols;
    const niveis = Array.from({ length: cols * (Math.ceil(t.H / l) + 1) }, () =>
      t.acaso.um([0, 0.3, 0.6, 1]),
    );
    preencher(t, (x, z) => {
      const [a, b] = [Math.floor(x / l) % cols, Math.floor(z / l)];
      return niveis[b * cols + a] as number;
    });
  },
  patinhas: (t) => {
    for (const { x, z, r } of espalhar(t, t.s * 0.24, t.s * 0.4, 1)) {
      const giro = t.acaso.entre(-0.6, 0.6);
      const almofada = (dx: number, dz: number, w: number, h: number) => {
        const [c, s] = [Math.cos(giro), Math.sin(giro)];
        const m = Math.max(w, h) * r;
        carimbar(t, x + (dx * c - dz * s) * r, z + (dx * s + dz * c) * r, m, (a, b) =>
          cupula(Math.hypot((a * c + b * s) / (w * r), (b * c - a * s) / (h * r))),
        );
      };
      almofada(0, -0.3, 0.5, 0.4);
      for (const k of [-1.5, -0.5, 0.5, 1.5])
        almofada(k * 0.44, 0.52 - Math.abs(k) * 0.24, 0.2, 0.26);
    }
  },
  ceu: (t) => {
    for (const { x, z, r } of espalhar(t, t.s * 0.09, t.s * 0.5, 1.2, 1100)) {
      const giro = t.acaso.entre(0, TAU);
      if (r > t.s * 0.32 && t.acaso.chance(0.55))
        carimbar(t, x, z, r, (dx, dz) => {
          const fora = r - Math.hypot(dx, dz);
          const dentro = Math.hypot(dx - r * 0.42, dz - r * 0.12) - r * 0.76;
          return suave(Math.min(fora, dentro) / (r * 0.16));
        });
      else if (r > t.s * 0.16)
        carimbar(t, x, z, r, (dx, dz) => {
          const a = Math.atan2(dz, dx) + giro;
          const d = Math.hypot(dx, dz) / r;
          const borda = 0.42 + 0.58 * Math.abs(Math.cos(a * 2.5)) ** 2.4;
          return suave((borda - d) / 0.3);
        });
      else carimbar(t, x, z, r, (dx, dz) => 0.8 * cupula(Math.hypot(dx, dz) / r));
    }
  },
  cogumelos: (t) => {
    for (const { x, z, r } of espalhar(t, t.s * 0.22, t.s * 0.46, 1)) {
      const giro = t.acaso.entre(-0.3, 0.3);
      const [c, s] = [Math.cos(giro), Math.sin(giro)];
      carimbar(t, x, z, r, (a, b) => {
        const [u, w] = [(a * c + b * s) / r, (b * c - a * s) / r];
        if (w > 0.02) {
          const chapeu = cupula(Math.hypot(u / 0.95, (w - 0.02) / 0.8));
          const pinta = [
            [0, 0.48, 0.16],
            [-0.48, 0.24, 0.12],
            [0.46, 0.26, 0.13],
          ].some(([p = 0, q = 0, k = 0]) => Math.hypot(u - p, w - q) < k);
          return pinta ? chapeu * 0.5 : chapeu;
        }
        const pe = Math.abs(u) / (0.26 + 0.1 * -w);
        return w > -0.85 ? 0.75 * cupula(pe) * suave((w + 0.85) / 0.15) : 0;
      });
    }
  },
  croche: (t) => {
    const cols = Math.max(10, Math.round(t.C / (t.s * 0.62)));
    const l = t.C / cols;
    const alto = l * 0.86;
    preencher(t, (x, z) => {
      // Cada ponto é um V: dois fios gordinhos que descem para o meio.
      const u = Math.abs(((x / l) % 1) * 2 - 1);
      const w = (((z / alto - u * 0.75) % 1) + 1) % 1;
      return (
        cupula(Math.abs(w * 2 - 1)) * Math.sqrt(Math.max(0, Math.sin(Math.PI * (0.06 + u * 0.88))))
      );
    });
  },
  azulejo: (t) => {
    const cols = Math.max(6, Math.round(t.C / (t.s * 1.5)));
    const l = t.C / cols;
    const linhas = Math.max(2, Math.round(t.H / l));
    const alto = t.H / linhas;
    preencher(t, (x, z) => {
      const [u, w] = [((x / l) % 1) * 2 - 1, ((((z / alto) % 1) + 1) % 1) * 2 - 1];
      const [a, b] = [Math.abs(u), Math.abs(w)];
      const mm = l / 2;
      const rejunte = suave(((1 - Math.max(a, b)) * mm - 0.5) / 0.9);
      const borda = (d: number) => suave((d * mm) / 1 + 0.5);
      const r = Math.hypot(u, w);
      const ang = Math.atan2(w, u);
      const flor = borda(0.3 + 0.36 * Math.abs(Math.cos(2 * ang)) ** 0.7 - r);
      const miolo = borda(0.17 - r) - borda(0.24 - r);
      const canto = borda(0.07 - Math.abs(Math.hypot(1 - a, 1 - b) - 0.42));
      return rejunte * Math.max(0.3, Math.max(flor + miolo, canto));
    });
  },
  babados: (t) => {
    const n = Math.max(3, Math.round(t.H / (t.s * 0.8)));
    const alto = t.H / n;
    const bicos = Math.max(7, Math.round(t.C / (t.s * 1.05)));
    preencher(t, (x, z) => {
      // Cada camada nasce rente à parede e abre até a beirada, que desce em ondas.
      const camada = (k: number) => {
        const giro = (((x / t.C) * bicos + (k % 2) / 2) % 1) * 2 - 1;
        const beirada = (k + 1) * alto + alto * 0.34 * (Math.sqrt(1 - giro * giro * 0.96) - 0.6);
        return (z - (beirada - alto * 1.25)) / (alto * 1.25);
      };
      const k = Math.floor(z / alto);
      const dentro = [k - 1, k, k + 1].map(camada).filter((v) => v >= 0 && v <= 1);
      return dentro.length ? Math.min(...dentro) ** 0.8 : 0;
    });
  },
  cortes: (t) => {
    const cols = Math.max(8, Math.round(t.C / (t.s * 0.62)));
    const l = t.C / cols;
    const alto = t.H / Math.max(2, Math.round(t.H / (t.s * 1.25)));
    preencher(t, (x, z) => {
      const corte = (mx: number, mz: number) => {
        const u = Math.abs(x / l - mx - Math.round(x / l - mx));
        const w = Math.abs(z / alto - mz - Math.round(z / alto - mz));
        const largo = 0.36 * Math.max(0, 1 - (w / 0.47) ** 2);
        return largo > 0 ? limitar(1 - u / largo) : 0;
      };
      return 1 - Math.max(corte(0, 0), corte(0.5, 0.5));
    });
  },
  losangos: (t) => {
    const cols = Math.max(7, Math.round(t.C / (t.s * 0.95)));
    const l = t.C / cols;
    const alto = t.H / Math.max(2, Math.round(t.H / (l * 1.25)));
    preencher(t, (x, z) => {
      const [a, b] = [x / l + z / alto, x / l - z / alto];
      const meio = (v: number) => Math.abs((((v % 1) + 1) % 1) * 2 - 1);
      return 1 - Math.max(meio(a), meio(b));
    });
  },
  ziguezague: (t) => {
    const cols = Math.max(6, Math.round(t.C / (t.s * 1.1)));
    const l = t.C / cols;
    const alto = t.H / Math.max(4, Math.round(t.H / (t.s * 0.55)));
    preencher(t, (x, z) => {
      const dente = Math.abs(((x / l) % 1) * 2 - 1);
      const w = (((z / alto - dente * 1.5) % 1) + 1) % 1;
      return cupula(Math.abs(w * 2 - 1) / 0.94);
    });
  },
  dobradura: (t) => {
    const cols = Math.max(9, Math.round(t.C / (t.s * 0.8)));
    const l = t.C / cols;
    const fileira = t.H / Math.max(3, Math.round(t.H / (t.s * 1.15)));
    preencher(t, (x, z) => {
      const sobe = Math.abs(((((z / fileira / 2) % 1) + 1) % 1) * 2 - 1);
      const w = (((x / l + sobe * 0.85) % 1) + 1) % 1;
      return 1 - Math.abs(w * 2 - 1);
    });
  },
  leques: (t) => {
    const cols = Math.max(6, Math.round(t.C / (t.s * 1.25)));
    const l = t.C / cols;
    const passo = l * 0.5;
    preencher(t, (x, z) => {
      // O leque de baixo cobre o de cima, como escamas de pé.
      const base = Math.floor(z / passo);
      for (let k = base - 2; k <= base + 1; k++) {
        const m = (((k % 2) + 2) % 2) / 2;
        const u = (x / l - m - Math.round(x / l - m)) * 2;
        const w = (z - k * passo) / (l / 2);
        const r = Math.hypot(u, w);
        if (w < 0 || r > 1) continue;
        const borda = suave(((1 - r) * l) / 2 / 0.9);
        const raios = 0.45 + 0.55 * Math.abs(Math.cos(Math.atan2(u, w) * 4.5));
        const arco = r > 0.8 ? 1 : r > 0.72 ? 0.15 : raios;
        return borda * arco;
      }
      return 0;
    });
  },
  borboletas: (t) => {
    for (const { x, z, r } of espalhar(t, t.s * 0.28, t.s * 0.5, 0.8)) {
      const giro = t.acaso.entre(-0.7, 0.7);
      const [c, s] = [Math.cos(giro), Math.sin(giro)];
      carimbar(t, x, z, r, (a, b) => {
        const [u, w] = [Math.abs(a * c + b * s) / r, (b * c - a * s) / r];
        const corpo = cupula(Math.hypot(u / 0.11, w / 0.5));
        const asa = (cu: number, cw: number, ru: number, rw: number, g: number) => {
          const [k, l] = [Math.cos(g), Math.sin(g)];
          const [p, q] = [u - cu, w - cw];
          const d = Math.hypot((p * k + q * l) / ru, (q * k - p * l) / rw);
          if (d >= 1) return 0;
          return d < 0.42 ? 0.35 : 0.85 * suave((1 - d) / 0.2) * suave((d - 0.42) / 0.1) + 0.05;
        };
        return Math.max(corpo, asa(0.48, 0.3, 0.46, 0.32, 0.7), asa(0.38, -0.34, 0.34, 0.26, -0.7));
      });
    }
  },
};

/** Quanto a parede inteira pode abrir por milímetro de subida: pouco menos de 45 graus. */
const ABERTURA_SEGURA = 0.9;

export type MapaDeArte = (t: number, ang: number) => number;

/** Onde entra o segundo desenho: positivo dentro, negativo fora, em mm até a divisa. */
function divisa(t: Tela, jeito: Mistura): (x: number, z: number) => number {
  const { C, H, s, acaso } = t;
  const fase = acaso.entre(0, TAU);
  if (jeito === 'faixa') {
    const [meio, meia] = [H * acaso.entre(0.42, 0.58), H * acaso.entre(0.14, 0.22)];
    return (_, z) => meia - Math.abs(z - meio);
  }
  if (jeito === 'diagonal')
    return (x, z) => (z - H / 2 - H * 0.42 * Math.sin((x / C) * TAU + fase)) * 0.8;
  if (jeito === 'ondulado') {
    const [n, onda] = [Math.round(acaso.entre(3, 6)), H * acaso.entre(0.06, 0.13)];
    return (x, z) => (z - H * 0.5 - onda * Math.sin((x / C) * TAU * n + fase)) * 0.8;
  }
  if (jeito === 'manchas') {
    const g = nuvem(t, s * 1.9);
    return (x, z) => (g(x, z) - 0.5) * s * 2.6;
  }
  const n = Math.max(3, Math.round(C / (H * 0.72)));
  const r = Math.min(H * 0.33, (C / n) * 0.42);
  return (x, z) => {
    const dx = ((((x / C) * n + 0.5) % 1) - 0.5) * (C / n);
    return r - Math.hypot(dx, z - H / 2);
  };
}

/** Deixa liso o lugar do nome, da logo e das figuras, para o desenho não atrapalhar. */
function abrirEspaco(t: Tela, p: Vaso) {
  const W = (p.diametroTopoMm + p.diametroBaseMm) / 2;
  const limpar = (angulo: number, altura: number, larg: number, alt: number) => {
    const cx = ((((angulo - 90) / 360) % 1) + 1) * t.C;
    const cz = (altura / 100) * t.H;
    const [rx, rz] = [larg / 2 + 3, alt / 2 + 3];
    for (let j = 0; j <= t.nz; j++)
      for (let i = 0; i < t.nx; i++) {
        let dx = Math.abs((i * t.C) / t.nx - (cx % t.C));
        dx = Math.min(dx, t.C - dx);
        const d = Math.hypot(dx / rx, ((j * t.H) / t.nz - cz) / rz);
        const o = j * t.nx + i;
        if (d < 1.3) t.h[o] = (t.h[o] as number) * suave((d - 1) / 0.2);
      }
  };
  for (const e of p.enfeites) {
    if (PECAS_DA_BORDA.includes(e.peca) || e.altura < 0 || e.peca.startsWith('faixa')) continue;
    const w = (W * e.tamanho) / 100;
    const gira = Math.abs(Math.sin((e.girar * Math.PI) / 180));
    const h = w * e.proporcao;
    for (const lado of e.par && e.angulo !== 0 ? [1, -1] : [1])
      limpar(e.angulo * lado, e.altura, w + (h - w) * gira, h + (w - h) * gira);
  }
  const n = p.nome.texto.trim().length;
  if (n > 0) {
    const alto = (W * p.nome.tamanho) / 100;
    limpar(p.nome.angulo, p.nome.altura, Math.min(n * alto * 0.85, t.C * 0.46), alto * 1.5);
  }
  if (p.logo) {
    const lado = (W * p.logo.tamanho) / 100;
    limpar(p.logo.angulo, p.logo.altura, lado, lado);
  }
}

/** Foto em relevo, com um friso em volta. */
function porFoto(t: Tela, p: Vaso, f: Foto) {
  const tons = Uint8Array.from(atob(f.tons), (c) => c.charCodeAt(0));
  const tom = (x: number, y: number) => {
    const [a, b] = [
      Math.min(f.colunas - 1, Math.max(0, x)),
      Math.min(f.linhas - 1, Math.max(0, y)),
    ];
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const em = (u: number, v: number) =>
      (tons[Math.min(f.linhas - 1, v) * f.colunas + Math.min(f.colunas - 1, u)] ?? 0) / 255;
    const [u, v] = [a - i, b - j];
    return (
      (em(i, j) * (1 - u) + em(i + 1, j) * u) * (1 - v) +
      (em(i, j + 1) * (1 - u) + em(i + 1, j + 1) * u) * v
    );
  };
  const largo = (((p.diametroTopoMm + p.diametroBaseMm) / 2) * f.tamanho) / 100;
  const [rx, rz] = [largo / 2, (largo * f.linhas) / f.colunas / 2];
  const cx = (((f.angulo - 90) / 360 + 2) % 1) * t.C;
  const cz = (f.altura / 100) * t.H;
  const [c, s] = [Math.cos((f.girar * Math.PI) / 180), Math.sin((f.girar * Math.PI) / 180)];
  /** Distância até a beirada, em mm. Positiva dentro da foto. */
  const beirada = (u: number, w: number) => {
    const menor = Math.min(rx, rz);
    if (f.moldura === 'redonda') return (1 - Math.hypot(u, w)) * menor;
    if (f.moldura === 'coracao') {
      const [x, y] = [u * 1.18, w * 1.12 + 0.12];
      const k = x * x + y * y - 1;
      return -(k * k * k - x * x * y * y * y) * menor * 0.4;
    }
    return Math.min((1 - Math.abs(u)) * rx, (1 - Math.abs(w)) * rz);
  };
  const raio = Math.hypot(rx, rz) + 4;
  const [px, pz] = [t.C / t.nx, t.H / t.nz];
  const meia = Math.min(Math.floor(t.nx / 2), Math.ceil(raio / px));
  const i0 = Math.round(cx / px);
  for (let j = Math.max(0, Math.ceil((cz - raio) / pz)); j <= Math.min(t.nz, (cz + raio) / pz); j++)
    for (let i = i0 - meia; i < i0 + meia; i++) {
      const [dx, dz] = [i * px - cx, j * pz - cz];
      const [u, w] = [(dx * c + dz * s) / rx, (dz * c - dx * s) / rz];
      const d = beirada(u, w);
      const o = j * t.nx + (((i % t.nx) + t.nx) % t.nx);
      const friso = f.moldura === 'sem' ? 0 : 2.2;
      if (d <= 0) continue;
      const imagem = tom(((u + 1) / 2) * (f.colunas - 1), ((1 - w) / 2) * (f.linhas - 1));
      t.h[o] = d < friso ? 1 : imagem * suave((d - friso) / 0.8);
    }
}

/** Recuo da parede, em mm, em cada ponto. Zero é o ponto mais alto do desenho. */
export function mapaDeArte(p: Vaso, nx: number, nz: number): MapaDeArte | null {
  const prof = profundidadeDaArte(p);
  if (!prof) return null;
  const semArte = { estilo: null, semente: 0, escala: 1, mistura: null, inclinacao: 0 };
  const { estilo, semente, escala, mistura, inclinacao } = p.arte ?? semArte;
  const raio = (p.diametroTopoMm + p.diametroBaseMm) / 4 + p.barrigaMm * 0.6;
  const C = TAU * raio;
  const H = p.alturaMm;
  const s = Math.max(9, Math.min(34, raio * 0.42)) * escala;
  const pintar = (qual: EstiloArte | null, n: number): Tela => {
    const acaso = sorteio(semente + n);
    const tela = { C, H, nx, nz, h: new Float32Array(nx * (nz + 1)), s, acaso };
    if (qual) ESTILOS[qual](tela);
    return tela;
  };
  const tela = pintar(estilo, 0);
  // Sem desenho, a parede fica no nível de cima e só a foto afunda.
  if (!estilo) tela.h.fill(1);
  if (mistura) {
    const outra = pintar(mistura.estilo, 1);
    const f = divisa(pintar(null, 2), mistura.jeito);
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i < nx; i++) {
        const o = j * nx + i;
        const d = f((i * C) / nx, (j * H) / nz);
        const dentro = (outra.h[o] as number) * suave((d - 1.6) / 1.2);
        const fora = (tela.h[o] as number) * suave((-d - 1.6) / 1.2);
        // Um friso separa os dois desenhos.
        tela.h[o] = Math.max(dentro, fora, suave((1.5 - Math.abs(d)) / 0.8));
      }
  }
  if (inclinacao) {
    const reto = tela.h.slice();
    for (let j = 0; j <= nz; j++) {
      const k = Math.round((inclinacao * j * nx) / nz);
      for (let i = 0; i < nx; i++)
        tela.h[j * nx + i] = reto[j * nx + ((((i - k) % nx) + nx) % nx)] as number;
    }
  }
  if (estilo) abrirEspaco(tela, p);
  for (const f of p.fotos) porFoto(tela, p, f);
  // Amacia os degraus da grade antes de criar as rampas.
  const bruto = tela.h.slice();
  const h = tela.h;
  const em = (i: number, j: number) =>
    bruto[Math.min(nz, Math.max(0, j)) * nx + ((i + nx) % nx)] as number;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i < nx; i++)
      h[j * nx + i] =
        em(i, j) * 0.4 + (em(i - 1, j) + em(i + 1, j) + em(i, j - 1) + em(i, j + 1)) * 0.15;
  for (let j = nz - 1; j >= 0; j--) {
    const abre = (raioNominal(p, (j + 1) / nz) - raioNominal(p, j / nz)) * nz;
    for (let i = 0; i < nx; i++) {
      const parede = (abre * contorno(p, (i / nx) * TAU)) / H;
      const sobe = (Math.max(0.12, ABERTURA_SEGURA - parede) * H) / nz / prof;
      const acima = (k: number) => h[(j + 1) * nx + ((i + k + nx) % nx)] as number;
      const o = j * nx + i;
      h[o] = Math.max(h[o] as number, acima(0) - sobe, Math.max(acima(-1), acima(1)) - sobe * 1.45);
    }
  }
  return (t, ang) => {
    const i = Math.round((ang / TAU) * nx) % nx;
    const j = Math.min(nz, Math.max(0, Math.round(t * nz)));
    return prof * (1 - (h[j * nx + i] as number));
  };
}
