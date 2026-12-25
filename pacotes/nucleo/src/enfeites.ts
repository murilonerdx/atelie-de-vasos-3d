// Enfeites: peças que saltam da parede ou sobem da borda. Todas nascem dentro da parede e crescem
// a no máximo 45 graus, para imprimir sem suporte.
import { type Enfeite, ehSimbolo, PECAS_DA_BORDA, type Peca, type Vaso } from '@atelie/contratos';
import { alturaDoCorpo } from './corpos.ts';
import letras from './letras.json' with { type: 'json' };
import type { Guardar, Motor, Solido } from './motor.ts';
import type { Qualidade } from './pecas.ts';
import { solido } from './pecas.ts';
import { raioDeDentro, raioEnvelope, raioNominal, recuoMaximo, TAU } from './perfil.ts';
import { desenharSimbolo } from './simbolos.ts';

type Recorte = InstanceType<Motor['CrossSection']>;
type Ponto = [number, number];

type Alfabeto = Record<string, [number, number[][]]>;
const LETRAS = letras as unknown as Record<Vaso['nome']['letra'], Alfabeto>;
export const LETRAS_DISPONIVEIS = `${Object.keys(LETRAS.redonda).join('')}♥`;
/** Traço mais fino que isto some na impressão com bico de 0,4 mm. */
const TRACO_MINIMO_MM = 0.9;
/** Engrossa as letras de traço fino, que sumiriam na impressão. */
const REFORCO_MM = { cursiva: 0, elegante: 0.2, mistica: 0.45, redonda: 0 };
const RELEVO_MINIMO_MM = 0.8;
/** O nome e a logo ocupam no máximo esta parte da volta. */
const arcoMaximo = (p: Vaso) => Math.PI * (p.formato === 'coracao' ? 0.28 : 0.9);
/** O nome inteiro precisa ser lido de frente, sem dar a volta no vaso. */
const ARCO_DO_NOME = Math.PI * 0.62;
/** A frente do coração é uma quina: ali a marca vai para o lado liso. */
const desvioDaMarca = (p: Vaso) => (p.formato === 'coracao' ? 50 : 0);

export const temEnfeites = (p: Vaso) =>
  p.enfeites.length > 0 || p.nome.texto.trim() !== '' || p.logo !== null;

export const larguraMedia = (p: Vaso) => (p.diametroTopoMm + p.diametroBaseMm) / 2;

const relevoDoNome = (largura: number) => Math.max(1.3, largura * 0.016);

const pontos = (n: number, f: (a: number) => Ponto): Ponto[] =>
  Array.from({ length: n }, (_, i) => f((i / n) * TAU));

/** Desenhos planos com largura 1, centrados na origem. */
const PLANAS: Partial<Record<Peca, Ponto[]>> = {
  circulo: pontos(40, (a) => [Math.cos(a) / 2, Math.sin(a) / 2]),
  triangulo: pontos(48, (a) => {
    const n = [0, 1, 2].map((k) => Math.max(0, Math.cos(a - Math.PI / 6 - (k * TAU) / 3)) ** 7);
    const r = 0.3 * n.reduce((x, y) => x + y, 0) ** (-1 / 7);
    return [r * Math.cos(a), r * Math.sin(a)];
  }),
  retangulo: pontos(40, (a) => {
    const r = (Math.abs(Math.cos(a)) ** 8 + Math.abs(Math.sin(a)) ** 8) ** (-1 / 8) / 2;
    return [r * Math.cos(a), r * Math.sin(a)];
  }),
  coracao: pontos(60, (a) => [
    Math.sin(a) ** 3 / 2,
    (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 32,
  ]),
  estrela: pontos(10, (a) => {
    const r = Math.round((a / TAU) * 10) % 2 ? 0.25 : 0.525;
    return [r * Math.sin(a), r * Math.cos(a)];
  }),
  folha: pontos(40, (a) => [
    Math.sign(Math.cos(a)) * (Math.abs(Math.cos(a)) ** 1.6 / 2),
    Math.sin(a) / 2,
  ]),
  gota: pontos(40, (a) => [(Math.cos(a) * (1 - Math.sin(a))) / 2.6, Math.sin(a) / 2]),
  laco: [
    [0.09, 0.1],
    [0.42, 0.27],
    [0.49, 0.24],
    [0.5, 0],
    [0.49, -0.24],
    [0.42, -0.27],
    [0.09, -0.1],
    [-0.09, -0.1],
    [-0.42, -0.27],
    [-0.49, -0.24],
    [-0.5, 0],
    [-0.49, 0.24],
    [-0.42, 0.27],
    [-0.09, 0.1],
  ],
  arco: [
    ...Array.from({ length: 21 }, (_, i): Ponto => {
      const a = Math.PI + (i / 20) * Math.PI;
      return [Math.cos(a) / 2, Math.sin(a) / 2 + 0.25];
    }),
    ...Array.from({ length: 21 }, (_, i): Ponto => {
      const a = TAU - (i / 20) * Math.PI;
      return [Math.cos(a) * 0.33, Math.sin(a) * 0.33 + 0.25];
    }),
  ],
};

/** Para a tela mostrar a mesma forma que sai no vaso. */
export const contornoDaPeca = (peca: Peca) => PLANAS[peca] ?? (PLANAS.circulo as Ponto[]);

/** Galho: segmentos grossos, sempre subindo, para se sustentarem sozinhos. */
const GALHOS: [Ponto, Ponto, number][] = [
  [[0, -0.1], [0.05, 0.45], 0.1],
  [[0.05, 0.45], [0.34, 1], 0.08],
  [[0.03, 0.3], [-0.26, 0.72], 0.075],
  [[0.12, 0.6], [-0.06, 0.98], 0.07],
];

export function montarEnfeites(
  motor: Motor,
  p: Vaso,
  qualidade: Qualidade,
  g: Guardar,
): Solido | null {
  if (!temEnfeites(p)) return null;
  const { CrossSection, Manifold } = motor;
  const H = p.alturaMm;
  const W = larguraMedia(p);
  const passo = qualidade === 'final' ? 2 : 4;
  const torcao = (p.torcaoGraus * Math.PI) / 180;
  const envelope = (z: number, ang: number) => raioEnvelope(p, z, ang);
  /** Quanto a parede já se abre para fora naquele trecho, por milímetro de altura. */
  const abertura = (z: number, meia: number) => {
    if (z < 0) return 0; // peito do corpo: parede reta
    let maior = 0;
    for (let k = -4; k <= 4; k++) {
      const x = Math.min(H - 1, Math.max(1, z + (meia * k) / 4));
      maior = Math.max(maior, (raioNominal(p, (x + 1) / H) - raioNominal(p, (x - 1) / H)) / 2);
    }
    return Math.min(0.6, maior);
  };
  // Raiz: atravessa a textura e entra na parede, sem chegar ao lado de dentro.
  const fundoDaTextura = recuoMaximo(p, p.diametroTopoMm / 2);
  const raiz = fundoDaTextura + p.paredeMm * 0.6;

  /**
   * Leva um sólido do plano (x = ao longo da parede, y = altura, z = para fora) para o vaso.
   * Com `subida`, o que está mais perto da parede desce, e a face de baixo vira uma rampa.
   */
  const enrolar = (plano: Solido, angulo: number, z0: number, salto = 0, subida = 0) => {
    const centro = -Math.PI / 2 + (angulo * Math.PI) / 180;
    const R = envelope(z0, centro);
    return g(
      plano.warp((v) => {
        const [s, y, fora] = v;
        const ang = centro + s / R;
        const z = z0 + y - (salto - fora) * subida;
        const r = envelope(z, ang) + fora;
        v[0] = r * Math.cos(ang);
        v[1] = r * Math.sin(ang);
        v[2] = z;
      }),
    );
  };

  /** Desenho plano em relevo: reto em cima e com rampa embaixo, para não ficar no ar. */
  const relevo = (cs: Recorte, angulo: number, z0: number, salto: number, degrau = 0.6) => {
    // Tira riscos finos demais para o bico.
    const f = TRACO_MINIMO_MM / 2;
    const firme = g(g(g(cs.offset(-f, 'Round')).offset(f, 'Round')).simplify(0.03));
    if (firme.isEmpty()) return null;
    const { min, max } = firme.bounds();
    const subida = 1.3 / (1 - abertura(z0, (max[1] - min[1]) / 2 + salto * 2));
    const placa = g(
      g(g(firme.extrude(salto + raiz)).translate([0, 0, -raiz])).refineToLength(passo),
    );
    // Cada cópia menos inclinada preenche o vão que a seguinte deixa em cima.
    const n = Math.min(12, Math.ceil(((salto + fundoDaTextura) * subida) / degrau));
    const copias = Array.from({ length: n + 1 }, (_, k) =>
      enrolar(placa, angulo, z0, salto, (subida * k) / n),
    );
    return g(Manifold.union(copias));
  };

  const bola = (
    e: Enfeite,
    angulo: number,
    girar: number,
    z0: number,
    w: number,
    salto: number,
  ) => {
    const h = w * e.proporcao;
    const esfera = g(Manifold.sphere(1, qualidade === 'final' ? 40 : 20));
    const cheia = g(g(esfera.scale([w / 2, h / 2, salto])).rotate([0, 0, girar]));
    const disco = g(
      g(Manifold.cylinder(raiz, 1, 1, 32)).scale([(w / 2) * 0.97, (h / 2) * 0.97, 1]),
    );
    const desce = (salto * 1.3) / (1 - abertura(z0, h / 2 + salto));
    const apoio = g(g(disco.rotate([0, 0, girar])).translate([0, -desce, -raiz]));
    const inteira = g(Manifold.hull([cheia, apoio]));
    // O que passa da raiz para dentro sai: a parede do vaso continua com a mesma espessura.
    const util = g(inteira.trimByPlane([0, 0, 1], -raiz));
    return enrolar(g(util.refineToLength(passo)), angulo, z0);
  };

  const faixa = (e: Enfeite, z0: number, alto: number, salto: number) => {
    const fofa = e.peca === 'faixa_fofa';
    const gomos = Math.max(8, Math.round((W * Math.PI) / (alto * 1.1)));
    const seg = Math.max(qualidade === 'final' ? 180 : 96, fofa ? gomos * 10 : 0);
    const n = 14;
    const baixo = Math.max(0, z0 - alto / 2);
    const cima = Math.min(H, z0 + alto / 2);
    const sobe = 1.15 / (1 - abertura(z0, alto / 2));
    const aneis = Array.from({ length: n + 1 }, (_, i) => {
      const z = baixo + ((cima - baixo) * i) / n;
      const u = (i / n) * 2 - 1;
      const cheio = fofa ? salto * Math.sqrt(Math.max(0, 1 - u ** 4)) : salto;
      const fora = Math.min(cheio, (z - baixo) / sobe - raiz);
      const giro = 0;
      const r = (a: number) => {
        const onda = fofa && fora > 0 ? 0.62 + 0.38 * Math.abs(Math.cos((a * gomos) / 2)) : 1;
        return envelope(z, a) + (fora > 0 ? fora * onda : fora);
      };
      return { z, giro, r };
    });
    return g(solido(motor, aneis, seg));
  };

  /** Continua a parede para cima, com a mesma espessura e a mesma curva. */
  const daBorda = (e: Enfeite, angulo: number, w: number, girar: number) => {
    const h = w * e.proporcao;
    const ov = 2;
    const espelho = Math.sign(angulo) || 1;
    let cs: Recorte;
    if (e.peca === 'galhada') {
      const partes = GALHOS.map(([a, b, r]) => {
        const disco = ([x, y]: Ponto) =>
          g(g(CrossSection.circle(r * h * 0.8, 20)).translate([x * w * espelho, y * h]));
        return g(CrossSection.hull([disco(a), disco(b)]));
      });
      cs = g(CrossSection.union(partes));
    } else {
      const base = (meia: number) =>
        g(g(CrossSection.square([meia * 2, ov * 2])).translate([-meia, -ov]));
      const elipse = (rx: number, ry: number, y: number) =>
        g(g(g(CrossSection.circle(1, 48)).scale([rx, ry])).translate([0, y]));
      if (e.peca === 'orelha_pontuda')
        cs = g(CrossSection.hull([base(w / 2), elipse(w * 0.07, w * 0.07, h - w * 0.07)]));
      else if (e.peca === 'aureola')
        cs = g(CrossSection.hull([base(w * 0.36), elipse(w / 2, h / 2, h * 0.36)]));
      else if (e.peca === 'orelha_redonda')
        cs = g(CrossSection.hull([base(w * 0.43), elipse(w / 2, h / 2, h * 0.32)]));
      else cs = g(CrossSection.hull([base(w * 0.3), elipse(w / 2, h / 2, h / 2)]));
      if (girar) cs = g(cs.rotate(girar));
    }
    cs = g(cs.intersect(g(g(CrossSection.square([w * 4, h * 3])).translate([-w * 2, -ov]))));
    const dentro = recuoMaximo(p, p.diametroTopoMm / 2);
    const centro = -Math.PI / 2 + (angulo * Math.PI) / 180;
    const grossura = envelope(H, centro) - dentro - raioDeDentro(p, 1, centro - torcao);
    let placa = g(g(cs.extrude(grossura)).translate([0, 0, -grossura - dentro]));
    if (e.peca !== 'galhada') {
      const fundo = Math.min(1.2, grossura - 1.5);
      const miolo = g(cs.offset(-w * 0.15, 'Round'));
      if (fundo > 0.3 && !miolo.isEmpty()) {
        // A borda do rebaixo é inclinada: o lado de cima não fica no ar.
        const degraus = Array.from({ length: 4 }, (_, k) => {
          const c = g(miolo.offset(-fundo * 1.1 * (1 - k / 3), 'Round'));
          return g(g(c.extrude(0.01)).translate([0, 0, -dentro - fundo + (fundo * k) / 3]));
        });
        const [a, z] = [degraus[0] as Solido, degraus[3] as Solido];
        const rebaixo = g(Manifold.hull([a, z, g(z.translate([0, 0, 1]))]));
        placa = g(placa.subtract(rebaixo));
      }
    }
    return enrolar(g(placa.refineToLength(passo)), angulo, H);
  };

  /**
   * Asa de xícara ou bico de bule: um cano gordinho que sai da parede subindo e, na asa, volta.
   * Nunca se deita mais de 45 graus, para se imprimir sem suporte.
   */
  const cano = (e: Enfeite, angulo: number, z0: number, w: number, grosso: number) => {
    const h = Math.max(w * e.proporcao, w * (e.peca === 'alca' ? 2.6 : 1.3));
    const centro = -Math.PI / 2 + (angulo * Math.PI) / 180;
    const n = e.peca === 'alca' ? 18 : 10;
    const topo = Math.min(H - grosso, z0 + h / 2);
    const base = Math.max(grosso * 2, topo - h);
    const seg = qualidade === 'final' ? 28 : 16;
    const nos = Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n;
      const z = base + (topo - base) * u;
      const sai =
        e.peca === 'alca'
          ? (Math.sqrt(1.09) - Math.sqrt((2 * u - 1) ** 2 + 0.09)) / (Math.sqrt(1.09) - 0.3)
          : u;
      const parede = envelope(base, centro) + (envelope(topo, centro) - envelope(base, centro)) * u;
      const raio = e.peca === 'alca' ? grosso : grosso * (1.7 - 0.8 * u);
      const bolinha = g(Manifold.sphere(raio, seg));
      return g(bolinha.translate([parede - raio + sai * w, 0, z]));
    });
    const inteiro = g(
      Manifold.union(nos.slice(1).map((b, i) => g(Manifold.hull([nos[i] as Solido, b])))),
    );
    const pronto = e.peca === 'bico' ? g(inteiro.trimByPlane([0, 0, -1], -topo)) : inteiro;
    return g(pronto.rotate([0, 0, (centro * 180) / Math.PI]));
  };

  const partes: Solido[] = [];
  const guardar = (s: Solido | null) => {
    if (s && !s.isEmpty()) partes.push(s);
  };
  // Em vaso redondo, a mesma peça em outro ângulo é a mesma peça girada: não recalcula.
  const prontas = new Map<string, Solido | null>();
  const repetir = (chave: string, angulo: number, criar: (angulo: number) => Solido | null) => {
    if (p.formato !== 'redondo') return criar(angulo);
    const pronta = prontas.get(chave) ?? criar(0);
    prontas.set(chave, pronta);
    return pronta && g(pronta.rotate([0, 0, angulo]));
  };
  for (const e of p.enfeites) {
    const w = (W * e.tamanho) / 100;
    const salto = Math.max(RELEVO_MINIMO_MM, (W * e.relevo) / 100);
    const z0 = (H * e.altura) / 100;
    if (e.peca === 'faixa' || e.peca === 'faixa_fofa') {
      guardar(faixa(e, z0, w, salto));
      continue;
    }
    const lados = e.par && e.angulo !== 0 ? [1, -1] : [1];
    for (const lado of lados) {
      const angulo = e.angulo * lado;
      const girar = e.girar * lado;
      const chave = JSON.stringify([e.peca, z0, w, e.proporcao, girar, salto, lado]);
      if (e.peca === 'alca' || e.peca === 'bico') guardar(cano(e, angulo, z0, w, salto));
      else if (PECAS_DA_BORDA.includes(e.peca)) guardar(daBorda(e, angulo, w, girar));
      else if (e.peca === 'bola')
        guardar(repetir(chave, angulo, (a) => bola(e, a, girar, z0, w, salto)));
      else {
        const plano = ehSimbolo(e.peca)
          ? desenharSimbolo(motor, e.peca, g)
          : g(CrossSection.nonZero([PLANAS[e.peca] as Ponto[]]));
        const cs = g(g(plano.scale([w * lado, w * e.proporcao])).rotate(girar));
        guardar(repetir(chave, angulo, (a) => relevo(cs, a, z0, salto, 0.7)));
      }
    }
  }

  const texto = p.nome.texto.trim();
  if (texto) {
    const alfabeto = LETRAS[p.nome.letra];
    const contornos: Ponto[][] = [];
    // Na cursiva, uma letra emenda na outra. Nas demais, um respiro evita que grudem no relevo.
    const respiro = p.nome.letra === 'cursiva' ? 0 : 25;
    let x = 0;
    for (const c of texto.normalize('NFC')) {
      if (c === '♥') {
        for (const q of [PLANAS.coracao as Ponto[]])
          contornos.push(q.map(([a, b]) => [x + 400 + a * 720, 350 + b * 720]));
        x += 800;
        continue;
      }
      const [avanco, desenhos] = alfabeto[c] ?? alfabeto[' '] ?? [300, []];
      for (const d of desenhos) contornos.push(emPares(d).map(([a, b]) => [a + x, b]));
      x += avanco + respiro;
    }
    const limite =
      (envelope((H * p.nome.altura) / 100, -Math.PI / 2) * Math.min(arcoMaximo(p), ARCO_DO_NOME)) /
      x;
    const k = Math.min((W * p.nome.tamanho) / 100 / 700, limite);
    if (contornos.length > 0) {
      const cs = g(g(CrossSection.nonZero(contornos)).translate([-x / 2, -300]));
      const salto = relevoDoNome(W);
      guardar(
        relevo(
          g(g(cs.scale(k)).offset(REFORCO_MM[p.nome.letra], 'Round')),
          p.nome.angulo + desvioDaMarca(p),
          (H * p.nome.altura) / 100,
          salto,
        ),
      );
    }
  }

  if (p.logo) {
    const { contornos, tamanho, angulo, altura } = p.logo;
    const cs = g(CrossSection.evenOdd(contornos.map(emPares)));
    if (!cs.isEmpty()) {
      const { min, max } = cs.bounds();
      const z0 = (H * altura) / 100;
      const largo = Math.min((W * tamanho) / 100, envelope(z0, -Math.PI / 2) * arcoMaximo(p));
      const k = Math.min(largo / (max[0] - min[0]), (H * 0.9) / (max[1] - min[1]));
      const meio = g(cs.translate([-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2]));
      guardar(relevo(g(meio.scale(k)), angulo + desvioDaMarca(p), z0, relevoDoNome(W)));
    }
  }

  if (partes.length === 0) return null;
  const tudo = g(Manifold.union(partes));
  // Nada passa para baixo da mesa. Com corpo, o lacinho pode descer sobre o peito.
  return g(tudo.trimByPlane([0, 0, 1], -alturaDoCorpo(p)));
}

const emPares = (d: number[]): Ponto[] =>
  Array.from({ length: d.length / 2 }, (_, i) => [d[i * 2] as number, d[i * 2 + 1] as number]);

/** Quanto os enfeites saltam na parte do vaso que fica dentro do pratinho. */
export function alcanceEmbaixo(p: Vaso, ateMm: number) {
  const W = larguraMedia(p);
  let maior = 0;
  for (const e of p.enfeites) {
    if (PECAS_DA_BORDA.includes(e.peca)) continue;
    const ehFaixa = e.peca === 'faixa' || e.peca === 'faixa_fofa';
    const ehCano = e.peca === 'alca' || e.peca === 'bico';
    const salto = Math.max(RELEVO_MINIMO_MM, (W * (ehCano ? e.tamanho : e.relevo)) / 100);
    const meia = ((W * e.tamanho) / 200) * (ehFaixa ? 1 : Math.max(1, e.proporcao));
    if ((p.alturaMm * e.altura) / 100 - meia - salto * 2 < ateMm) maior = Math.max(maior, salto);
  }
  for (const { altura, tamanho } of [p.nome.texto.trim() ? p.nome : null, p.logo].filter(
    (x) => x !== null,
  ))
    if ((p.alturaMm * altura) / 100 - (W * tamanho) / 200 - 3 < ateMm)
      maior = Math.max(maior, relevoDoNome(W));
  return maior;
}
