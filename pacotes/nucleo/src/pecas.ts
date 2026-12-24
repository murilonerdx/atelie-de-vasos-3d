import type { Vaso } from '@atelie/contratos';
import { comLimpeza, extrairMalha, type Malha, type Motor, type Solido } from './motor.ts';
import {
  MedidaImpossivel,
  orbitaDosFuros,
  raioInterno,
  raioNominal,
  recuo,
  TAU,
} from './perfil.ts';

export type Qualidade = 'previa' | 'final';
interface Anel {
  z: number;
  giro: number;
  r: (ang: number) => number;
}

/** Voltas com divisões suficientes para o relevo pedido aparecer inteiro. */
export function divisoes(p: Vaso, qualidade: Qualidade) {
  const { tipo, quantidade: n } = p.textura;
  const base = qualidade === 'final' ? 180 : 96;
  if (tipo === 'lisa') return base;
  // Facetas: múltiplo da quantidade, para cada quina cair exatamente em um ponto.
  if (tipo === 'facetas') return n * Math.ceil(base / n);
  const pontos = qualidade === 'final' ? 9 : 6;
  return n * pontos <= base ? base : n * (qualidade === 'final' ? 12 : 6);
}

/** Sólido de revolução generalizado: anéis de pontos com tampa em cima e embaixo. */
function solido(motor: Motor, aneis: Anel[], seg: number): Solido {
  const v: number[] = [];
  const t: number[] = [];
  const n = aneis.length;
  for (const { z, r, giro } of aneis)
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU;
      const raio = r(a);
      v.push(raio * Math.cos(a + giro), raio * Math.sin(a + giro), z);
    }
  const id = (i: number, j: number) => i * seg + (j % seg);
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < seg; j++) {
      t.push(id(i, j), id(i, j + 1), id(i + 1, j + 1));
      t.push(id(i, j), id(i + 1, j + 1), id(i + 1, j));
    }
  const cb = v.length / 3;
  v.push(0, 0, (aneis[0] as Anel).z);
  const ct = v.length / 3;
  v.push(0, 0, (aneis[n - 1] as Anel).z);
  for (let j = 0; j < seg; j++) {
    t.push(cb, id(0, j + 1), id(0, j));
    t.push(ct, id(n - 1, j), id(n - 1, j + 1));
  }
  return new motor.Manifold(
    new motor.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(v),
      triVerts: new Uint32Array(t),
    }),
  );
}

type Guardar = <S extends Solido>(s: S) => S;

function montarVaso(motor: Motor, p: Vaso, qualidade: Qualidade, g: Guardar): Solido {
  const { Manifold } = motor;
  const seg = divisoes(p, qualidade);
  const segInterno = qualidade === 'final' ? 180 : 96;
  const camadas = qualidade === 'final' ? 96 : 48;
  const H = p.alturaMm;
  const rad = (p.torcaoGraus * Math.PI) / 180;
  const externo: Anel[] = [];
  const interno: Anel[] = [];
  const t0 = p.fundoMm / H;
  for (let i = 0; i <= camadas; i++) {
    const t = t0 + (1 - t0) * (i / camadas);
    const r = raioInterno(p, t);
    if (r <= p.furos.diametroMm)
      throw new MedidaImpossivel('Cavidade pequena demais para estas medidas');
    interno.push({ z: t * H, giro: 0, r: () => r });
  }
  const topo = raioInterno(p, 1);
  interno.push({ z: H + 1, giro: 0, r: () => topo }); // passa da borda para o corte ficar limpo
  for (let i = 0; i <= camadas; i++) {
    const t = i / camadas;
    const r = raioNominal(p, t);
    externo.push({ z: t * H, giro: rad * t, r: (a) => r - recuo(p, r, a) });
  }

  let vaso = g(g(solido(motor, externo, seg)).subtract(g(solido(motor, interno, segInterno))));
  const { quantidade, diametroMm } = p.furos;
  const orbita = orbitaDosFuros(p);
  for (let k = 0; k < quantidade; k++) {
    const a = (k / quantidade) * TAU;
    const furo = g(Manifold.cylinder(p.fundoMm + 2, diametroMm / 2, diametroMm / 2, 48));
    vaso = g(vaso.subtract(g(furo.translate([orbita * Math.cos(a), orbita * Math.sin(a), -1]))));
  }
  return vaso;
}

export const FOLGA_PRATINHO_MM = 6;
export const ALTURA_PRATINHO_MM = 14;
export const NERVURA_MM = 2;

/** Espaço mínimo entre o corpo do vaso e a borda do pratinho, para ele assentar sem travar. */
export const ENCAIXE_PRATINHO_MM = 2;

/**
 * Raio de fora. A folga padrão parte da base; um vaso que abre muito logo no começo ganha um
 * pratinho mais largo, porque encostaria na borda antes de assentar nas nervuras.
 */
export function raioPratinho(p: Vaso) {
  const dentroDoPrato = Math.max(0, ALTURA_PRATINHO_MM - p.fundoMm - NERVURA_MM);
  let corpo = 0;
  for (let i = 0; i <= 12; i++)
    corpo = Math.max(corpo, raioNominal(p, (dentroDoPrato * i) / 12 / p.alturaMm));
  return (
    Math.max(p.diametroBaseMm / 2 + FOLGA_PRATINHO_MM, corpo + ENCAIXE_PRATINHO_MM) + p.paredeMm
  );
}

/** Pratinho com 3 nervuras: o vaso fica apoiado acima do fundo e a água consegue sair. */
function montarPratinho(motor: Motor, p: Vaso, qualidade: Qualidade, g: Guardar): Solido {
  const { Manifold } = motor;
  const seg = qualidade === 'final' ? 180 : 96;
  const r = raioPratinho(p);
  const dentro = g(Manifold.cylinder(ALTURA_PRATINHO_MM, r - p.paredeMm, r - p.paredeMm, seg));
  let prato = g(
    g(Manifold.cylinder(ALTURA_PRATINHO_MM, r, r, seg)).subtract(
      g(dentro.translate([0, 0, p.fundoMm])),
    ),
  );
  const comp = p.diametroBaseMm / 2 - 6;
  for (let k = 0; k < 3; k++) {
    const barra = g(Manifold.cube([comp, 2.4, NERVURA_MM + 0.5]));
    const naAltura = g(barra.translate([6, -1.2, p.fundoMm - 0.5]));
    prato = g(prato.add(g(naAltura.rotate([0, 0, k * 120]))));
  }
  return prato;
}

export interface Pecas {
  vaso: Malha;
  pratinho: Malha | null;
}

/** Com `cortar`, devolve só a metade de trás, para mostrar a parede e o fundo por dentro. */
export function criarPecas(
  motor: Motor,
  p: Vaso,
  { qualidade = 'final', cortar = false }: { qualidade?: Qualidade; cortar?: boolean } = {},
): Pecas {
  return comLimpeza((g) => {
    const fechar = (s: Solido) => extrairMalha(cortar ? g(s.trimByPlane([0, 1, 0], 0)) : s);
    return {
      vaso: fechar(montarVaso(motor, p, qualidade, g)),
      pratinho: p.pratinho ? fechar(montarPratinho(motor, p, qualidade, g)) : null,
    };
  });
}
