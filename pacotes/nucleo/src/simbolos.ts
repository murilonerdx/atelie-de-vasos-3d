// Símbolos em relevo: desenhos próprios, de traço simples, com largura 1 e centrados na origem.
// Os traços têm pelo menos 0,03 para continuarem visíveis em um vaso pequeno.
import type { Simbolo } from '@atelie/contratos';
import type { Guardar, Motor } from './motor.ts';

type Recorte = InstanceType<Motor['CrossSection']>;
type P = [number, number];
const RAD = Math.PI / 180;

export function desenharSimbolo(motor: Motor, simbolo: Simbolo, g: Guardar): Recorte {
  const { CrossSection } = motor;
  const T = 0.042; // traço padrão

  const une = (...cs: Recorte[]) => g(CrossSection.union(cs));
  const tira = (a: Recorte, ...bs: Recorte[]) => g(a.subtract(une(...bs)));
  const mover = (c: Recorte, x: number, y: number) => g(c.translate([x, y]));
  const girar = (c: Recorte, graus: number) => g(c.rotate(graus));
  const disco = (x: number, y: number, r: number, ry = r) =>
    mover(g(g(CrossSection.circle(1, 48)).scale([r, ry])), x, y);
  const anel = (x: number, y: number, r: number, t = T) => tira(disco(x, y, r), disco(x, y, r - t));
  const poli = (...p: P[]) => g(CrossSection.nonZero([p]));
  const casco = (...cs: Recorte[]) => g(CrossSection.hull(cs));
  const caixa = (x: number, y: number, l: number, a: number) =>
    mover(g(CrossSection.square([l, a], true)), x, y);
  const traco = (p: P[], t = T, fim = t) => {
    const raio = (i: number) => (t + ((fim - t) * i) / (p.length - 1)) / 2;
    const pontas = p.map(([x, y], i) => mover(g(CrossSection.circle(raio(i), 14)), x, y));
    return une(...pontas.slice(1).map((c, i) => casco(pontas[i] as Recorte, c)));
  };
  /** Curva suave que passa por todos os pontos. */
  const curva = (p: P[], passos = 8): P[] => {
    const em = (i: number) => p[Math.min(p.length - 1, Math.max(0, i))] as P;
    const saida: P[] = [];
    for (let i = 0; i < p.length - 1; i++)
      for (let k = 0; k < passos; k++) {
        const t = k / passos;
        const eixo = (d: 0 | 1) => {
          const [a, b, c, e] = [em(i - 1)[d], em(i)[d], em(i + 1)[d], em(i + 2)[d]];
          return (
            0.5 *
            (2 * b +
              (c - a) * t +
              (2 * a - 5 * b + 4 * c - e) * t * t +
              (3 * b - a - 3 * c + e) * t * t * t)
          );
        };
        saida.push([eixo(0), eixo(1)]);
      }
    saida.push(em(p.length - 1));
    return saida;
  };
  const arco = (x: number, y: number, r: number, de: number, ate: number, n = 24): P[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (de + ((ate - de) * i) / n) * RAD;
      return [x + r * Math.cos(a), y + r * Math.sin(a)];
    });
  const volta = (n: number, fn: (graus: number, i: number) => Recorte) =>
    une(...Array.from({ length: n }, (_, i) => fn((360 / n) * i, i)));
  const espelho = (c: Recorte) => une(c, g(c.mirror([1, 0])));
  /** Pétala de pé, com a base na origem. */
  const petala = (alto: number, largo: number) => {
    const r = (alto * alto + largo * largo) / (4 * largo);
    const d = r - largo / 2;
    return g(disco(-d, alto / 2, r).intersect(disco(d, alto / 2, r)));
  };
  const contornoDe = (c: Recorte, t = T) => tira(c, g(c.offset(-t, 'Round')));
  const estrela = (pontas: number, r: number, dentro: number, giro = 90) =>
    poli(
      ...Array.from({ length: pontas * 2 }, (_, i): P => {
        const a = (giro + (180 / pontas) * i) * RAD;
        const d = i % 2 ? dentro : r;
        return [d * Math.cos(a), d * Math.sin(a)];
      }),
    );
  const coracao = (x: number, y: number, l: number) =>
    mover(
      poli(
        ...Array.from({ length: 60 }, (_, i): P => {
          const a = (i / 60) * 2 * Math.PI;
          const k = l / 32;
          return [
            16 * Math.sin(a) ** 3 * k,
            (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * k,
          ];
        }),
      ),
      x,
      y,
    );
  const cruz = (x: number, y: number, alto: number, t: number) =>
    une(caixa(x, y, t, alto), caixa(x, y + alto * 0.17, alto * 0.62, t));

  const desenhos: Record<Simbolo, () => Recorte> = {
    lotus: () => {
      // De trás para a frente: cada pétala recorta um respiro nas que ficam atrás dela.
      let flor = g(CrossSection.square([0, 0]));
      for (const [graus, alto, largo] of [
        [78, 0.5, 0.17],
        [54, 0.52, 0.2],
        [28, 0.55, 0.22],
        [0, 0.6, 0.24],
      ] as const) {
        const uma = mover(petala(alto, largo), 0, -0.25);
        const giradas = graus
          ? [graus, -graus].map((a) => mover(girar(petala(alto, largo), a), 0, -0.25))
          : [uma];
        const frente = une(...giradas);
        flor = une(tira(flor, g(frente.offset(0.022, 'Round'))), frente);
      }
      return une(flor, traco(arco(0, 0.12, 0.47, 238, 302), 0.035));
    },
    mandala: () =>
      une(
        anel(0, 0, 0.5, 0.03),
        volta(12, (a) => girar(mover(contornoDe(petala(0.2, 0.13), 0.028), 0, 0.27), a)),
        anel(0, 0, 0.285, 0.03),
        volta(8, (a) => girar(mover(petala(0.15, 0.085), 0, 0.1), a)),
        anel(0, 0, 0.1, 0.03),
        disco(0, 0, 0.035),
      ),
    chakra: () =>
      une(
        volta(8, (a) => girar(mover(petala(0.26, 0.2), 0, 0.24), a + 22.5)),
        anel(0, 0, 0.29, 0.07),
        disco(0, 0, 0.12),
      ),
    om: () =>
      une(
        traco(
          curva([
            [-0.4, 0.24],
            [-0.29, 0.33],
            [-0.15, 0.31],
            [-0.09, 0.2],
            [-0.15, 0.08],
            [-0.27, 0.04],
          ]),
          0.05,
          0.075,
        ),
        traco(
          curva([
            [-0.27, 0.04],
            [-0.1, 0.02],
            [-0.01, -0.12],
            [-0.07, -0.29],
            [-0.23, -0.35],
            [-0.38, -0.27],
            [-0.45, -0.13],
          ]),
          0.085,
          0.045,
        ),
        traco(
          curva([
            [-0.06, -0.02],
            [0.05, 0.03],
            [0.14, -0.03],
            [0.21, -0.14],
            [0.32, -0.17],
            [0.42, -0.08],
            [0.43, 0.05],
            [0.35, 0.13],
            [0.25, 0.1],
          ]),
          0.07,
          0.045,
        ),
        tira(disco(0.17, 0.42, 0.16), disco(0.17, 0.48, 0.165)),
        girar(mover(caixa(0, 0, 0.085, 0.085), 0.445, 0.205), 45),
      ),
    yin_yang: () => {
      const direita = g(disco(0, 0, 0.47).intersect(caixa(0.5, 0, 1, 1)));
      const gota = tira(une(direita, disco(0, -0.235, 0.235)), disco(0, 0.235, 0.235));
      return une(anel(0, 0, 0.5, 0.035), tira(gota, disco(0, -0.235, 0.07)), disco(0, 0.235, 0.07));
    },
    hamsa: () => {
      const dedo = (x: number, y: number, r: number) =>
        casco(disco(x, y, r), disco(x * 0.95, -0.05, r));
      const mao = une(
        casco(disco(0, -0.12, 0.29, 0.3), caixa(0, 0.0, 0.54, 0.1)),
        dedo(0, 0.42, 0.075),
        espelho(dedo(0.175, 0.34, 0.072)),
        espelho(
          traco(
            curva([
              [0.22, -0.18],
              [0.34, -0.04],
              [0.37, 0.1],
              [0.45, 0.16],
            ]),
            0.15,
            0.09,
          ),
        ),
      );
      const olho = g(disco(0, 0.02, 0.24).intersect(disco(0, -0.26, 0.24)));
      return une(tira(mao, olho), anel(0, -0.12, 0.075, 0.03), disco(0, -0.12, 0.02));
    },
    olho_grego: () => une(anel(0, 0, 0.5, 0.13), anel(0, 0, 0.29, 0.08), disco(0, 0, 0.12)),
    terceiro_olho: () => {
      const amendoa = mover(girar(petala(1, 0.46), 90), 0.5, -0.05);
      const raio = (a: number, de: number, ate: number) =>
        traco([
          [de * Math.cos(a * RAD), -0.05 + de * Math.sin(a * RAD)],
          [ate * Math.cos(a * RAD), -0.05 + ate * Math.sin(a * RAD)],
        ]);
      return une(
        contornoDe(amendoa, 0.045),
        anel(0, -0.05, 0.155, 0.045),
        disco(0, -0.05, 0.06),
        ...[90, 66, 114, 42, 138].map((a, i) => raio(a, 0.29, i === 0 ? 0.5 : 0.44)),
        ...[270, 294, 246].map((a) => raio(a, 0.29, 0.39)),
      );
    },
    lua: () => tira(disco(0.02, 0, 0.5), disco(0.2, 0.08, 0.4)),
    lua_estrela: () =>
      une(
        tira(disco(-0.04, 0, 0.46), disco(0.1, 0.04, 0.38)),
        mover(estrela(5, 0.17, 0.07), 0.2, 0.05),
      ),
    sol: () =>
      une(
        disco(0, 0, 0.2),
        anel(0, 0, 0.28, 0.04),
        volta(16, (a, i) =>
          girar(
            i % 2
              ? traco([
                  [0, 0.33],
                  [0, 0.4],
                ])
              : poli([-0.055, 0.31], [0.055, 0.31], [0, 0.5]),
            a,
          ),
        ),
      ),
    cruz: () => une(cruz(0, 0, 1.3, 0.15)),
    pomba: () => {
      // Pomba vista de frente, de asas abertas, descendo.
      const pena = (a: number, alto: number, largo: number) =>
        mover(girar(petala(alto, largo), a), 0.05, 0.02);
      const asa = une(
        pena(-52, 0.5, 0.13),
        pena(-68, 0.5, 0.12),
        pena(-84, 0.44, 0.11),
        pena(-100, 0.35, 0.1),
        pena(-118, 0.25, 0.09),
      );
      const rabo = [-22, 0, 22].map((a) => mover(girar(petala(0.32, 0.11), a), 0, 0.08));
      const corpo = casco(disco(0, 0.08, 0.085), disco(0, -0.14, 0.06));
      const bico = poli([-0.035, -0.24], [0, -0.33], [0.035, -0.24]);
      return une(espelho(asa), ...rabo, corpo, disco(0, -0.2, 0.068), bico);
    },
    nossa_senhora: () => {
      const manto = casco(disco(0, 0.42, 0.115), disco(0, 0.2, 0.17), disco(0, -0.42, 0.2, 0.08));
      const rosto = disco(0, 0.385, 0.062, 0.078);
      const maos = poli([-0.05, 0.02], [0, 0.17], [0.05, 0.02], [0, -0.04]);
      const dobra = espelho(
        traco(
          [
            [0.035, -0.09],
            [0.1, -0.5],
          ],
          0.028,
        ),
      );
      const veu = espelho(
        traco(
          curva([
            [0.06, 0.28],
            [0.105, 0.12],
            [0.06, -0.03],
          ]),
          0.028,
        ),
      );
      const figura = une(
        tira(manto, g(rosto.offset(0.026, 'Round')), g(maos.offset(0.024, 'Round')), dobra, veu),
        rosto,
        maos,
      );
      const raios = Array.from({ length: 19 }, (_, i) => {
        const a = (-45 + 15 * i) * RAD;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const longe = i % 2 ? 1 : 0.88;
        return traco(
          [
            [0.33 * c, 0.03 + 0.62 * s],
            [0.5 * longe * c, 0.03 + 0.82 * longe * s],
          ],
          0.045,
          0.03,
        );
      });
      const lua = tira(disco(0, -0.44, 0.27), disco(0, -0.33, 0.29));
      return une(figura, ...raios, lua);
    },
    sagrado_coracao: () => {
      const chama = (x: number, y: number, a: number, k: number) =>
        mover(girar(petala(0.3 * k, 0.12 * k), a), x, y);
      const cor = coracao(0, -0.12, 0.72);
      const espinhos = traco(
        Array.from(
          { length: 13 },
          (_, i): P => [-0.36 + i * 0.06, -0.1 + (i % 2 ? 0.035 : -0.035)],
        ),
        0.03,
      );
      return une(
        tira(cor, espinhos),
        chama(0, 0.1, 0, 1),
        chama(-0.04, 0.12, 24, 0.8),
        chama(0.04, 0.12, -24, 0.8),
        cruz(0, 0.47, 0.26, 0.05),
        ...[-160, -135, -110, 160, 135, 110].map((a) => {
          const s = Math.sin(-a * RAD);
          const c = Math.cos(-a * RAD);
          return traco(
            [
              [0.36 * s * 1.05, -0.12 + 0.42 * c],
              [0.36 * s * 1.35, -0.12 + 0.56 * c],
            ],
            0.035,
          );
        }),
      );
    },
    terco: () => {
      const contas = Array.from({ length: 22 }, (_, i) => {
        const a = (270 + (360 / 22) * i) * RAD;
        return disco(0.36 * Math.cos(a), 0.24 + 0.36 * Math.sin(a), i % 5 === 0 ? 0.05 : 0.038);
      });
      return une(
        anel(0, 0.24, 0.374, 0.028),
        ...contas,
        traco(
          [
            [0, -0.12],
            [0, -0.4],
          ],
          0.028,
        ),
        disco(0, -0.22, 0.04),
        disco(0, -0.31, 0.04),
        cruz(0, -0.56, 0.36, 0.08),
      );
    },
    peixe: () => {
      const meio = curva([
        [-0.5, 0],
        [-0.3, 0.17],
        [-0.05, 0.22],
        [0.2, 0.12],
        [0.48, -0.17],
      ]);
      const lado = traco(meio, 0.06);
      return une(lado, g(lado.mirror([0, 1])));
    },
    arvore_da_vida: () => {
      const galho = (p: P[], t: number) => espelho(traco(curva(p), t, 0.026));
      const folhas = (
        [
          [0.09, 0.36, -10],
          [0.2, 0.31, -35],
          [0.3, 0.2, -60],
          [0.35, 0.07, -85],
          [0.13, 0.22, -20],
          [0.23, 0.12, -55],
          [0.2, 0.0, -80],
        ] as const
      ).map(([x, y, a]) => espelho(mover(girar(mover(petala(0.11, 0.065), 0, -0.04), a), x, y)));
      return une(
        anel(0, 0, 0.5, 0.04),
        casco(disco(0, 0.12, 0.022), disco(0, -0.16, 0.05)),
        traco(
          [
            [0, 0.1],
            [0, 0.36],
          ],
          0.035,
        ),
        galho(
          [
            [0, 0.02],
            [0.1, 0.13],
            [0.2, 0.31],
          ],
          0.04,
        ),
        galho(
          [
            [0, -0.06],
            [0.16, 0.05],
            [0.31, 0.2],
          ],
          0.045,
        ),
        galho(
          [
            [0, -0.1],
            [0.15, -0.03],
            [0.34, 0.07],
          ],
          0.04,
        ),
        galho(
          [
            [0, -0.15],
            [0.08, -0.25],
            [0.24, -0.28],
            [0.36, -0.31],
          ],
          0.05,
        ),
        galho(
          [
            [0, -0.16],
            [0.05, -0.3],
            [0.14, -0.38],
            [0.18, -0.46],
          ],
          0.045,
        ),
        traco(
          [
            [0, -0.18],
            [0, -0.47],
          ],
          0.04,
        ),
        ...folhas,
        mover(petala(0.11, 0.065), 0, 0.33),
      );
    },
    hexagrama: () => {
      const tri = contornoDe(estrela(3, 0.56, 0.28), 0.06);
      return une(tri, girar(tri, 180));
    },
    pentagrama: () => {
      const p = [0, 2, 4, 1, 3, 0].map((k): P => {
        const a = (90 + 72 * k) * RAD;
        return [0.46 * Math.cos(a), 0.46 * Math.sin(a)];
      });
      return une(anel(0, 0, 0.5), traco(p));
    },
    triquetra: () => {
      const r = 0.42;
      const c = r / Math.sqrt(3);
      const roda = [30, 150, 270].map((a) =>
        disco(c * Math.cos(a * RAD), c * Math.sin(a * RAD), r),
      ) as [Recorte, Recorte, Recorte];
      const pares = [
        [0, 1],
        [1, 2],
        [2, 0],
      ] as const;
      return une(
        ...pares.map(([a, b]) => contornoDe(g(roda[a].intersect(roda[b])), 0.05)),
        anel(0, 0, 0.29),
      );
    },
    ankh: () => {
      const alca = tira(disco(0, 0.4, 0.2, 0.27), disco(0, 0.4, 0.1, 0.165));
      return une(alca, caixa(0, 0.08, 0.72, 0.13), caixa(0, -0.27, 0.14, 0.76));
    },
    flor_da_vida: () => {
      const r = 0.235;
      const rodas = volta(6, (a) => girar(anel(0, r, r + 0.014, 0.028), a));
      return une(rodas, anel(0, 0, r + 0.014, 0.028), anel(0, 0, 0.5, 0.034));
    },
    roda_do_dharma: () =>
      une(
        anel(0, 0, 0.44, 0.075),
        anel(0, 0, 0.13, 0.045),
        disco(0, 0, 0.04),
        volta(8, (a) =>
          girar(
            une(
              traco([
                [0, 0.1],
                [0, 0.4],
              ]),
              disco(0, 0.46, 0.045),
            ),
            a,
          ),
        ),
      ),
    buzio: () => {
      const concha = casco(disco(0, 0.12, 0.34, 0.42), disco(0, -0.32, 0.2, 0.24));
      const fenda = petala(0.86, 0.13);
      const dentes = Array.from({ length: 7 }, (_, i) => caixa(0, -0.3 + i * 0.1, 0.25, 0.034));
      return tira(concha, mover(fenda, 0, -0.45), ...dentes);
    },
    arco_e_flecha: () =>
      une(
        traco(arco(-0.24, 0, 0.6, -62, 62), 0.06),
        traco(
          [
            [0.04, 0.53],
            [-0.12, 0],
            [0.04, -0.53],
          ],
          0.03,
        ),
        traco(
          [
            [-0.38, 0],
            [0.44, 0],
          ],
          0.045,
        ),
        poli([0.5, 0], [0.33, 0.1], [0.37, 0], [0.33, -0.1]),
        ...[-0.36, -0.29].flatMap((x) =>
          [1, -1].map((l) =>
            traco(
              [
                [x, 0],
                [x - 0.09, 0.09 * l],
              ],
              0.035,
            ),
          ),
        ),
      ),
    machado_duplo: () => {
      const lamina = poli(
        [0.02, 0.27],
        [0.2, 0.3],
        ...curva([
          [0.42, 0.5],
          [0.5, 0.2],
          [0.42, -0.1],
        ]),
        [0.2, 0.1],
        [0.02, 0.13],
      );
      return une(espelho(lamina), caixa(0, -0.05, 0.085, 1.15), disco(0, 0.53, 0.07));
    },
    vela: () => {
      const cera = casco(
        disco(-0.17, -0.42, 0.04),
        disco(0.17, -0.42, 0.04),
        caixa(0, 0.1, 0.42, 0.04),
      );
      const chama = mover(petala(0.46, 0.26), 0, 0.2);
      const pingo = traco(
        [
          [0.09, 0.13],
          [0.09, -0.1],
        ],
        0.03,
      );
      const brilho = [35, 65, 115, 145].map((a) =>
        traco([
          [0.27 * Math.cos(a * RAD), 0.38 + 0.27 * Math.sin(a * RAD)],
          [0.4 * Math.cos(a * RAD), 0.38 + 0.4 * Math.sin(a * RAD)],
        ]),
      );
      return une(tira(cera, pingo), tira(chama, mover(petala(0.2, 0.1), 0, 0.25)), ...brilho);
    },
    asas: () => {
      const pena = (a: number, alto: number, y: number) =>
        mover(girar(petala(alto, 0.115), a), 0.045, y);
      return espelho(
        une(
          pena(-42, 0.6, 0.05),
          pena(-60, 0.53, 0.02),
          pena(-78, 0.45, -0.02),
          pena(-97, 0.36, -0.05),
          pena(-118, 0.27, -0.07),
          disco(0.09, 0.02, 0.08, 0.12),
        ),
      );
    },
  };
  return desenhos[simbolo]();
}
