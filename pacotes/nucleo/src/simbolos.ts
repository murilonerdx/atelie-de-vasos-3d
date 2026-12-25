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

  const G = 0.075; // traço dos signos
  const risco = (p: P[], t = G) => traco(curva(p), t);
  /** As três hastes que Virgem e Escorpião têm em comum. */
  const hastes = () =>
    une(
      risco([
        [-0.44, 0.3],
        [-0.36, 0.35],
        [-0.31, 0.24],
        [-0.31, -0.3],
      ]),
      risco([
        [-0.31, 0.2],
        [-0.21, 0.35],
        [-0.11, 0.24],
        [-0.11, -0.3],
      ]),
      risco([
        [-0.11, 0.2],
        [-0.01, 0.35],
        [0.09, 0.24],
        [0.09, -0.18],
      ]),
    );

  const triangulo = (r: number, t = 0.05) => contornoDe(estrela(3, r, r / 2, -90), t);
  /** Flor de chakra: anel, pétalas em volta e o sinal no meio. */
  const chakra = (petalas: number, largo: number, meio: Recorte) =>
    une(
      anel(0, 0, 0.3, 0.045),
      volta(petalas, (a) => girar(mover(petala(0.21, largo), 0, 0.285), a)),
      meio,
    );
  /** Runa dentro de um seixo. */
  const runa = (...riscos: P[][]) =>
    tira(disco(0, 0, 0.38, 0.49), ...riscos.map((r) => traco(r, 0.075)));

  const desenhos: Record<Simbolo, () => Recorte> = {
    cajado: () => {
      const saia = (y: number, r: number) =>
        une(
          casco(disco(-r, y, 0.025), disco(r, y, 0.025), disco(0, y + 0.07, 0.04)),
          ...[-1, -0.34, 0.34, 1].map((k) =>
            une(
              traco(
                [
                  [k * r, y],
                  [k * r, y - 0.09],
                ],
                0.03,
              ),
              disco(k * r, y - 0.1, 0.03),
            ),
          ),
        );
      const ave = une(
        casco(disco(-0.03, 0.57, 0.06, 0.05), disco(0.13, 0.55, 0.015)),
        disco(-0.09, 0.62, 0.045),
        poli([-0.12, 0.64], [-0.19, 0.61], [-0.12, 0.6]),
        girar(mover(petala(0.18, 0.08), 0.35, 0.44), 28),
      );
      return une(
        caixa(0, -0.03, 0.055, 1.12),
        ave,
        saia(0.36, 0.18),
        saia(0.13, 0.25),
        saia(-0.1, 0.32),
      );
    },
    abebe: () =>
      une(
        tira(disco(0, 0.17, 0.35), disco(0, 0.17, 0.29)),
        disco(0, 0.17, 0.2),
        volta(12, (a) => mover(girar(disco(0, 0.37, 0.05), a), 0, 0.17)),
        casco(disco(0, -0.2, 0.05), disco(0, -0.5, 0.035)),
        disco(0, -0.53, 0.06),
      ),
    espada: () => {
      const lamina = poli(
        ...curva([
          [-0.055, -0.2],
          [-0.075, 0.2],
          [0.02, 0.66],
        ]),
        ...curva([
          [0.02, 0.66],
          [0.12, 0.3],
          [0.065, -0.2],
        ]),
      );
      return une(
        lamina,
        risco(
          [
            [-0.24, -0.17],
            [-0.12, -0.23],
            [0.12, -0.23],
            [0.24, -0.17],
          ],
          0.07,
        ),
        casco(disco(0, -0.25, 0.035), disco(0, -0.48, 0.035)),
        disco(0, -0.53, 0.065),
      );
    },
    raio: () =>
      poli([0.12, 0.55], [-0.29, -0.07], [-0.03, -0.07], [-0.15, -0.55], [0.3, 0.13], [0.04, 0.13]),
    folhas: () => {
      const folha = (alto: number, largo: number) =>
        tira(
          petala(alto, largo),
          traco(
            [
              [0, 0.06],
              [0, alto * 0.75],
            ],
            0.03,
          ),
        );
      return une(
        traco(
          [
            [0, -0.5],
            [0, 0.12],
          ],
          0.04,
        ),
        mover(folha(0.46, 0.19), 0, 0.08),
        espelho(mover(girar(folha(0.42, 0.17), -52), 0, 0.02)),
        espelho(mover(girar(folha(0.38, 0.16), -62), 0, -0.2)),
      );
    },
    ondas: () => {
      const crista = (x: number) =>
        une(
          risco(
            [
              [x - 0.25, -0.12],
              [x - 0.12, 0.02],
              [x + 0.03, 0.17],
              [x + 0.18, 0.12],
              [x + 0.19, -0.01],
              [x + 0.1, -0.04],
            ],
            0.06,
          ),
        );
      const mar = (y: number) =>
        risco(
          Array.from({ length: 9 }, (_, i): P => [-0.46 + i * 0.115, y + (i % 2 ? 0.045 : -0.045)]),
          0.055,
        );
      return une(
        crista(-0.24),
        crista(0.21),
        mar(-0.17),
        mar(-0.31),
        mover(estrela(5, 0.11, 0.046), 0, 0.37),
      );
    },
    cristal: () => {
      const ponta = (x: number, alto: number, l: number, a: number) => {
        const lado = l / 2;
        const corpo = poli(
          [-lado, 0],
          [lado, 0],
          [lado, alto * 0.72],
          [0, alto],
          [-lado, alto * 0.72],
        );
        const quina = traco(
          [
            [lado * 0.3, 0.02],
            [lado * 0.3, alto * 0.68],
            [0, alto],
          ],
          0.028,
        );
        const teto = traco(
          [
            [-lado, alto * 0.72],
            [lado * 0.3, alto * 0.68],
            [lado, alto * 0.72],
          ],
          0.028,
        );
        return mover(girar(tira(corpo, quina, teto), a), x, -0.42);
      };
      const meio = ponta(0, 0.95, 0.27, 0);
      const folga = g(casco(meio).offset(0.028, 'Round'));
      return une(
        meio,
        tira(une(ponta(-0.15, 0.68, 0.21, 20), ponta(0.15, 0.62, 0.21, -22)), folga),
        casco(disco(-0.27, -0.45, 0.04), disco(0.27, -0.45, 0.04)),
      );
    },
    olho_de_horus: () =>
      une(
        risco(
          [
            [-0.46, 0.27],
            [-0.15, 0.37],
            [0.18, 0.33],
            [0.47, 0.2],
          ],
          0.075,
        ),
        risco(
          [
            [-0.46, 0.06],
            [-0.17, 0.21],
            [0.12, 0.19],
            [0.36, 0.04],
          ],
          0.055,
        ),
        risco(
          [
            [-0.46, 0.06],
            [-0.17, -0.06],
            [0.12, -0.05],
            [0.47, 0.03],
          ],
          0.055,
        ),
        disco(-0.03, 0.075, 0.09),
        traco(
          [
            [-0.12, -0.06],
            [-0.14, -0.36],
          ],
          0.07,
          0.05,
        ),
        risco(
          [
            [0.02, -0.05],
            [0.12, -0.24],
            [0.3, -0.35],
            [0.43, -0.27],
            [0.38, -0.17],
            [0.3, -0.21],
          ],
          0.055,
        ),
      ),
    serpente: () => {
      const cabeca = girar(
        tira(
          casco(disco(0, 0.4, 0.085, 0.075), disco(0.17, 0.4, 0.045)),
          disco(0.05, 0.425, 0.022),
        ),
        8,
      );
      const corpo = traco(arco(0, 0, 0.4, 100, 427, 60), 0.12, 0.035);
      return une(corpo, cabeca);
    },
    espiral_tripla: () =>
      volta(3, (a) =>
        girar(
          traco(
            Array.from({ length: 44 }, (_, i): P => {
              const t = i / 43;
              const r = 0.03 + 0.2 * t;
              const v = (-90 + 560 * (1 - t)) * RAD;
              return [r * Math.cos(v), 0.265 + r * Math.sin(v)];
            }).concat([[0, 0]]),
            0.05,
          ),
          a,
        ),
      ),
    runa_protecao: () =>
      runa(
        [
          [0, -0.31],
          [0, 0.31],
        ],
        [
          [-0.17, 0.25],
          [0, 0.02],
          [0.17, 0.25],
        ],
      ),
    runa_fartura: () =>
      runa(
        [
          [-0.1, -0.31],
          [-0.1, 0.31],
        ],
        [
          [-0.1, 0.05],
          [0.15, 0.25],
        ],
        [
          [-0.1, -0.13],
          [0.18, 0.09],
        ],
      ),
    runa_alegria: () =>
      runa([
        [-0.1, -0.31],
        [-0.1, 0.31],
        [0.14, 0.15],
        [-0.1, -0.01],
      ]),
    runa_uniao: () =>
      runa(
        [
          [-0.17, -0.25],
          [0.17, 0.25],
        ],
        [
          [0.17, -0.25],
          [-0.17, 0.25],
        ],
      ),
    chakra_raiz: () =>
      chakra(
        4,
        0.27,
        une(tira(caixa(0, 0, 0.32, 0.32), caixa(0, 0, 0.23, 0.23)), disco(0, 0, 0.055)),
      ),
    chakra_sacral: () => chakra(6, 0.22, tira(disco(0, 0, 0.2), disco(0, 0.09, 0.17))),
    chakra_plexo: () => chakra(10, 0.155, triangulo(0.21)),
    chakra_coracao: () => {
      const tri = contornoDe(estrela(3, 0.23, 0.115), 0.04);
      return chakra(12, 0.13, une(tri, girar(tri, 180)));
    },
    chakra_garganta: () => chakra(16, 0.1, une(triangulo(0.225, 0.045), disco(0, 0, 0.05))),
    chakra_testa: () => une(girar(chakra(2, 0.3, disco(0, 0, 0.045)), 90), triangulo(0.22)),
    chakra_coroa: () =>
      une(
        volta(16, (a) => girar(mover(petala(0.17, 0.095), 0, 0.325), a)),
        volta(10, (a) => girar(mover(petala(0.16, 0.1), 0, 0.15), a)),
        disco(0, 0, 0.11),
      ),
    aries: () =>
      espelho(
        risco([
          [0, -0.42],
          [0.01, 0.02],
          [0.12, 0.33],
          [0.29, 0.39],
          [0.41, 0.26],
          [0.34, 0.09],
        ]),
      ),
    touro: () =>
      une(
        anel(0, -0.17, 0.29, G),
        risco([
          [-0.42, 0.42],
          [-0.27, 0.19],
          [0, 0.09],
          [0.27, 0.19],
          [0.42, 0.42],
        ]),
      ),
    gemeos: () =>
      une(
        espelho(
          traco(
            [
              [0.16, -0.32],
              [0.16, 0.32],
            ],
            G,
          ),
        ),
        risco([
          [-0.4, 0.43],
          [0, 0.31],
          [0.4, 0.43],
        ]),
        risco([
          [-0.4, -0.43],
          [0, -0.31],
          [0.4, -0.43],
        ]),
      ),
    cancer: () => {
      const metade = une(
        anel(-0.25, 0.1, 0.155, 0.07),
        risco([
          [-0.37, 0.15],
          [-0.22, 0.31],
          [0.08, 0.36],
          [0.43, 0.22],
        ]),
      );
      return une(metade, girar(metade, 180));
    },
    leao: () =>
      une(
        anel(-0.22, -0.1, 0.16, G),
        risco([
          [-0.13, 0.0],
          [-0.2, 0.24],
          [-0.02, 0.41],
          [0.17, 0.27],
          [0.11, 0],
          [0.09, -0.27],
          [0.2, -0.4],
          [0.35, -0.3],
        ]),
      ),
    virgem: () =>
      une(
        hastes(),
        risco([
          [0.09, -0.18],
          [0.17, -0.36],
          [0.36, -0.43],
        ]),
        risco([
          [0.09, 0.08],
          [0.24, 0.23],
          [0.36, 0.09],
          [0.27, -0.14],
          [0, -0.43],
        ]),
      ),
    libra: () =>
      une(
        traco(
          [
            [-0.44, -0.34],
            [0.44, -0.34],
          ],
          G,
        ),
        traco(
          [
            [-0.44, -0.14],
            [-0.15, -0.14],
            ...arco(0, 0.09, 0.27, 238, -58),
            [0.15, -0.14],
            [0.44, -0.14],
          ],
          G,
        ),
      ),
    escorpiao: () =>
      une(
        hastes(),
        risco([
          [0.09, -0.18],
          [0.16, -0.35],
          [0.3, -0.33],
          [0.37, -0.2],
        ]),
        poli([0.26, -0.18], [0.47, -0.24], [0.42, -0.02]),
      ),
    sagitario: () =>
      une(
        traco(
          [
            [-0.38, -0.38],
            [0.36, 0.36],
          ],
          G,
        ),
        traco(
          [
            [0.04, 0.4],
            [0.4, 0.4],
            [0.4, 0.04],
          ],
          G,
        ),
        traco(
          [
            [-0.33, 0.05],
            [0.05, -0.33],
          ],
          G,
        ),
      ),
    capricornio: () =>
      une(
        risco([
          [-0.44, 0.34],
          [-0.34, 0.3],
          [-0.29, 0.1],
          [-0.29, -0.2],
        ]),
        risco([
          [-0.29, 0.1],
          [-0.17, 0.35],
          [-0.03, 0.27],
          [0, 0],
          [-0.01, -0.24],
          [-0.09, -0.4],
          [-0.22, -0.43],
        ]),
        anel(0.17, -0.13, 0.2, G),
      ),
    aquario: () => {
      const onda = traco(
        [
          [-0.45, 0.02],
          [-0.27, 0.22],
          [-0.11, 0.04],
          [0.09, 0.22],
          [0.24, 0.04],
          [0.44, 0.22],
        ],
        G,
      );
      return une(onda, mover(onda, 0, -0.27));
    },
    peixes: () =>
      une(
        espelho(
          risco([
            [0.38, 0.44],
            [0.17, 0.2],
            [0.12, 0],
            [0.17, -0.2],
            [0.38, -0.44],
          ]),
        ),
        traco(
          [
            [-0.36, 0],
            [0.36, 0],
          ],
          G,
        ),
      ),
    patinha: () =>
      une(
        casco(disco(0, -0.1, 0.17, 0.14), espelho(disco(0.14, -0.27, 0.11, 0.1))),
        espelho(girar(disco(0.16, 0.27, 0.095, 0.14), -8)),
        espelho(girar(disco(0.36, 0.13, 0.085, 0.125), -22)),
      ),
    xicara: () =>
      une(
        casco(caixa(-0.06, 0.05, 0.6, 0.03), disco(-0.18, -0.2, 0.1), disco(0.06, -0.2, 0.1)),
        tira(anel(0.25, -0.06, 0.16, 0.06), caixa(-0.05, -0.06, 0.5, 0.3)),
        casco(disco(-0.38, -0.38, 0.03), disco(0.26, -0.38, 0.03)),
        ...[-0.2, -0.05, 0.1].map((x) =>
          risco(
            [
              [x, 0.15],
              [x + 0.045, 0.23],
              [x - 0.02, 0.32],
              [x + 0.03, 0.41],
            ],
            0.045,
          ),
        ),
      ),
    nota_musical: () =>
      une(
        girar(disco(-0.34, -0.22, 0.15, 0.11), 18),
        girar(disco(0.17, -0.3, 0.15, 0.11), 18),
        traco(
          [
            [-0.15, -0.3],
            [-0.15, 0.3],
          ],
          0.06,
        ),
        traco(
          [
            [0.37, -0.2],
            [0.37, 0.4],
          ],
          0.06,
        ),
        poli([-0.18, 0.2], [0.4, 0.3], [0.4, 0.44], [-0.18, 0.34]),
      ),
    livro: () => {
      const pagina = poli(
        ...curva([
          [0.03, 0.24],
          [0.16, 0.31],
          [0.32, 0.3],
          [0.47, 0.25],
        ]),
        ...curva([
          [0.47, -0.21],
          [0.32, -0.16],
          [0.16, -0.15],
          [0.03, -0.22],
        ]),
      );
      const linhas = [0.17, 0.05, -0.07].map((y) =>
        risco(
          [
            [0.11, y],
            [0.22, y + 0.03],
            [0.39, y + 0.005],
          ],
          0.038,
        ),
      );
      return une(
        espelho(tira(pagina, ...linhas)),
        risco(
          [
            [-0.47, -0.3],
            [-0.2, -0.24],
            [0, -0.31],
            [0.2, -0.24],
            [0.47, -0.3],
          ],
          0.05,
        ),
      );
    },
    infinito: () =>
      traco(
        Array.from({ length: 65 }, (_, i): P => {
          const a = (i / 64) * 2 * Math.PI;
          const k = 0.45 / (1 + Math.sin(a) ** 2);
          return [k * Math.cos(a), 1.25 * k * Math.sin(a) * Math.cos(a)];
        }),
        0.095,
      ),
    rosa: () => {
      // Pétalas cheias em camadas, separadas por sulcos, com o miolo enrolado.
      const camada = (r: number, giro: number, n = 5) =>
        une(
          disco(0, 0, r * 0.8),
          volta(n, (d) => {
            const a = (d + giro) * RAD;
            return disco(r * 0.6 * Math.cos(a), r * 0.6 * Math.sin(a), r * 0.46);
          }),
        );
      const miolo = Array.from({ length: 16 }, (_, i): P => {
        const [a, r] = [i * 0.42, 0.008 + i * 0.0052];
        return [r * Math.cos(a), r * Math.sin(a)];
      });
      const flor = tira(
        camada(0.37, 18),
        contornoDe(camada(0.265, 54), 0.03),
        contornoDe(camada(0.16, 0, 4), 0.028),
        traco(miolo, 0.026),
      );
      const folha = girar(petala(0.36, 0.2), -112);
      return une(
        mover(flor, 0, 0.1),
        espelho(tira(mover(folha, 0.1, -0.2), mover(camada(0.4, 18), 0, 0.1))),
      );
    },
    passarinho: () => {
      const corpo = une(
        casco(disco(0.02, 0.02, 0.2, 0.16), disco(-0.12, 0.01, 0.09)),
        disco(0.2, 0.17, 0.125),
        casco(disco(-0.12, 0.02, 0.07), disco(-0.45, 0.13, 0.03), disco(-0.43, 0.04, 0.03)),
        poli([0.3, 0.21], [0.46, 0.15], [0.3, 0.12]),
      );
      const asa = girar(disco(0, 0, 0.16, 0.09), 20);
      return une(
        tira(corpo, mover(contornoDe(asa, 0.035), -0.03, 0.03), disco(0.235, 0.195, 0.024)),
        risco(
          [
            [-0.42, -0.2],
            [-0.05, -0.15],
            [0.42, -0.21],
          ],
          0.055,
        ),
        mover(girar(petala(0.2, 0.11), -40), 0.24, -0.17),
      );
    },
    casinha: () =>
      une(
        tira(caixa(0, -0.16, 0.62, 0.48), une(caixa(0, -0.27, 0.14, 0.26), disco(0, -0.14, 0.07))),
        poli([-0.46, 0.12], [0.46, 0.12], [0, 0.5]),
        caixa(0.25, 0.32, 0.11, 0.26),
      ),
    borboleta: () => {
      const asa = une(
        girar(disco(0.27, 0.05, 0.25, 0.17), 38),
        girar(disco(0.25, 0, 0.18, 0.13), -42),
      );
      const miolo = une(
        girar(disco(0.3, 0.05, 0.11, 0.07), 38),
        girar(disco(0.27, 0, 0.07, 0.05), -42),
      );
      const corpo = casco(disco(0, 0.13, 0.035), disco(0, -0.2, 0.025));
      return une(
        tira(espelho(tira(asa, miolo)), g(corpo.offset(0.025, 'Round'))),
        corpo,
        espelho(
          risco(
            [
              [0, 0.13],
              [0.04, 0.27],
              [0.12, 0.35],
            ],
            0.035,
          ),
        ),
      );
    },
    batimento: () =>
      tira(
        coracao(0, 0.03, 0.98),
        traco(
          [
            [-0.6, 0.02],
            [-0.2, 0.02],
            [-0.11, 0.2],
            [0.02, -0.2],
            [0.13, 0.12],
            [0.19, 0.02],
            [0.6, 0.02],
          ],
          0.055,
        ),
      ),
    dente: () => {
      const lado = curva([
        [0, 0.31],
        [0.19, 0.38],
        [0.35, 0.25],
        [0.34, 0],
        [0.26, -0.2],
        [0.2, -0.43],
        [0.11, -0.41],
        [0.07, -0.18],
        [0, -0.1],
      ]);
      const dente = poli(...lado.map(([x, y]): P => [-x, y]), ...lado.toReversed());
      const olhos = espelho(disco(0.12, 0.12, 0.034, 0.045));
      return tira(dente, olhos, traco(arco(0, 0.07, 0.1, 215, 325), 0.04));
    },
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
