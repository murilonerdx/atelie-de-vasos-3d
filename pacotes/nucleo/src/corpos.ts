// Corpos que ficam embaixo do vaso. Medidas em centésimos da maior largura do vaso, com a frente
// em -y. Tudo que toca a mesa nasce de um disco apoiado nela, para imprimir sem suporte.
import type { Vaso } from '@atelie/contratos';
import type { Guardar, Motor, Solido } from './motor.ts';
import type { Qualidade } from './pecas.ts';
import { solido } from './pecas.ts';
import { orbitaDosFuros, raioNominal, TAU } from './perfil.ts';

type P3 = [number, number, number];
const maiorLargura = (p: Vaso) => {
  let r = 0;
  for (let i = 0; i <= 32; i++) r = Math.max(r, raioNominal(p, i / 32));
  return r * 2;
};
const ehBichinho = (p: Vaso) => p.corpo.startsWith('bichinho');

/** Altura do corpo: onde o fundo do vaso se apoia. */
export const alturaDoCorpo = (p: Vaso) =>
  p.corpo === 'nenhum' ? 0 : maiorLargura(p) * (ehBichinho(p) ? 0.6 : 0.56);

export function montarCorpo(
  motor: Motor,
  p: Vaso,
  qualidade: Qualidade,
  g: Guardar,
): Solido | null {
  if (p.corpo === 'nenhum') return null;
  const { CrossSection, Manifold } = motor;
  const u = maiorLargura(p) / 100;
  const H = alturaDoCorpo(p) / u;
  const pescoco = p.diametroBaseMm / 2 / u;
  const seg = qualidade === 'final' ? 40 : 24;
  const partes: Solido[] = [];
  const cortes: Solido[] = [];

  const bola = ([x, y, z]: P3, [rx, ry, rz]: P3) =>
    g(
      g(g(Manifold.sphere(1, seg)).scale([rx * u, ry * u, rz * u])).translate([
        x * u,
        y * u,
        z * u,
      ]),
    );
  const disco = (x: number, y: number, z: number, rx: number, ry = rx) =>
    g(
      g(g(Manifold.cylinder(0.4, 1, 1, seg)).scale([rx * u, ry * u, 1])).translate([
        x * u,
        y * u,
        z * u,
      ]),
    );
  /** Elipsoide assentado na mesa. */
  const assentada = (c: P3, r: P3, pe = 0.8) =>
    g(Manifold.hull([bola(c, r), disco(c[0], c[1], 0, r[0] * pe, r[1] * pe)]));
  const membro = (a: P3, ra: number, b: P3, rb: number) =>
    g(Manifold.hull([bola(a, [ra, ra, ra]), bola(b, [rb, rb, rb])]));
  /** Membro deitado na mesa, com a parte de baixo achatada. */
  const deitado = (pontos: [number, number][], r: number) => {
    for (let i = 1; i < pontos.length; i++) {
      const pontas = [pontos[i - 1], pontos[i]].flatMap((q) => {
        const [x, y] = q as [number, number];
        return [bola([x, y, r * 0.88], [r, r, r]), disco(x, y, 0, r * 0.76)];
      });
      partes.push(g(Manifold.hull(pontas)));
    }
  };
  /** Fenda com teto em ponta, que não precisa de apoio. */
  const fenda = (larg: number, alto: number, comp: number) => {
    const cs = g(
      new CrossSection([
        [
          [-larg / 2, -1],
          [larg / 2, -1],
          [larg / 2, alto - larg * 0.6],
          [0, alto],
          [-larg / 2, alto - larg * 0.6],
        ],
      ]),
    );
    return g(g(cs.extrude(comp)).rotate([90, 0, 0])); // vai de y = 0 até y = -comp
  };
  const pata = (x: number, y: number, r: P3) => {
    partes.push(assentada([x, y, r[2] * 0.5], r));
    for (const d of [-0.32, 0.32]) {
      const f = fenda(Math.max(0.9, 1.3 * u), r[2] * 1.15 * u, 6 * u);
      cortes.push(g(f.translate([(x + d * r[0]) * u, (y - r[1] * 0.68) * u, 0])));
    }
  };

  /** Penas que sobem a mais de 50 graus, saindo das costas. */
  const asas = () =>
    [-1, 1].flatMap((l) =>
      (
        [
          [57, 52],
          [68, 56],
          [79, 56],
        ] as const
      ).map(([graus, comp]) => {
        const a = (graus * Math.PI) / 180;
        const de: P3 = [l * 7, 15, H * 0.3];
        const ate: P3 = [l * (7 + comp * Math.cos(a)), 20, H * 0.3 + comp * Math.sin(a)];
        return g(Manifold.hull([bola(de, [5, 4, 5]), bola(ate, [7, 3.2, 7])]));
      }),
    );

  if (ehBichinho(p)) {
    partes.push(
      g(
        Manifold.hull([
          disco(0, 0, H - 0.4 / u, pescoco + 0.6),
          bola([0, 2, H * 0.38], [37, 39, H * 0.34]),
          disco(0, 5, 0, 34, 34),
        ]),
      ),
    );
    for (const l of [-1, 1]) {
      partes.push(membro([l * 15, -20, H * 0.66], 11, [l * 16, -33, 9], 8.5));
      pata(l * 16.5, -38, [10.5, 13, 10]);
      partes.push(assentada([l * 29, 14, 17], [14, 22, 19], 0.86));
      pata(l * 33, -9, [9.5, 14, 9]);
    }
    if (p.corpo === 'bichinho_pompom')
      partes.push(g(Manifold.hull([bola([0, 42, 17], [12, 12, 12]), disco(0, 37, 0, 8)])));
    else
      deitado(
        [
          [4, 38],
          [20, 46],
          [36, 43],
          [47, 31],
          [50, 17],
        ],
        6.5,
      );
  } else {
    const perfil: [number, number][] = [
      [0, 23.5],
      [0.12, 24.5],
      [0.35, 23],
      [0.6, 18.5],
      [0.8, Math.max(14.5, pescoco - 6)],
      [1, pescoco + 0.4],
    ];
    const aneis = perfil.map(([t, r]) => ({ z: t * H * u, giro: 0, r: () => r * u }));
    partes.push(g(solido(motor, aneis, seg * 2)));
    const medita = p.corpo === 'meditando';
    for (const l of [-1, 1]) {
      // Meditando, as mãos descansam sobre os joelhos.
      const mao: P3 = medita ? [l * 28, -9, 16] : [l * 33, 5, 7];
      partes.push(membro([l * 12, 1, H * 0.74], 5.5, mao, 5));
      partes.push(
        medita ? bola([l * 29, -12, 16], [6, 7, 5]) : assentada([l * 34, 3, 4], [6, 8, 5]),
      );
    }
    const perna = medita ? 9.5 : 8.5;
    if (p.corpo === 'anjinho') partes.push(...asas());
    if (medita)
      for (const l of [-1, 1]) {
        deitado(
          [
            [l * 14, 4],
            [l * 33, -11],
            [l * -4, l > 0 ? -34 : -27],
          ],
          perna,
        );
      }
    else
      deitado(
        [
          [-9, -8],
          [-17, -62],
        ],
        perna,
      );
    if (p.corpo === 'sentado' || p.corpo === 'anjinho')
      deitado(
        [
          [9, -8],
          [17, -62],
        ],
        perna,
      );
    else if (p.corpo === 'perna_dobrada')
      deitado(
        [
          [9, -8],
          [37, -30],
          [14, -54],
        ],
        perna,
      );
  }

  // A água desce pelos furos do vaso, atravessa o corpo e sai por trás.
  const { quantidade, diametroMm } = p.furos;
  const orbita = orbitaDosFuros(p);
  for (let k = 0; k < quantidade; k++) {
    const a = (k / quantidade) * TAU;
    const canal = g(Manifold.cylinder(H * u + 2, diametroMm / 2, diametroMm / 2, 32));
    cortes.push(g(canal.translate([orbita * Math.cos(a), orbita * Math.sin(a), -1])));
  }
  if (quantidade > 0) {
    const larg = Math.max(5, diametroMm * 0.75);
    const saida = fenda(larg, larg * 0.95, 80 * u);
    cortes.push(g(saida.translate([0, 80 * u, 0])));
  }
  const cheio = g(g(Manifold.union(partes)).trimByPlane([0, 0, 1], 0));
  return g(cheio.subtract(g(Manifold.union(cortes))));
}

/** Quem imprime não enche o corpo: usa casca e uma trama leve por dentro. */
const CASCA_MM = 1.6;
const TRAMA = 0.15;
export const volumeVazio = (corpo: Solido) =>
  Math.max(0, (corpo.volume() - corpo.surfaceArea() * CASCA_MM) * (1 - TRAMA));
