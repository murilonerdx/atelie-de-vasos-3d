import { temPratinho, type Vaso } from '@atelie/contratos';
import { mapaDeArte } from './arte.ts';
import { alturaDoCorpo, montarCorpo, volumeVazio } from './corpos.ts';
import { alcanceEmbaixo, montarEnfeites, temEnfeites } from './enfeites.ts';
import {
  comLimpeza,
  extrairMalha,
  type Guardar,
  type Malha,
  type Motor,
  type Solido,
} from './motor.ts';
import {
  MedidaImpossivel,
  maiorContorno,
  orbitaDosFuros,
  raioDeDentro,
  raioExterno,
  raioInterno,
  raioNominal,
  TAU,
} from './perfil.ts';

export type Qualidade = 'previa' | 'final';
export interface Anel {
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
export function solido(motor: Motor, aneis: Anel[], seg: number): Solido {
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

/** A união deixa farelos menores que uma gota do bico. Pedaço maior que isso continua reprovando. */
const FARELO_MM3 = 0.5;
function semLascas(motor: Motor, s: Solido, g: Guardar) {
  const partes = s.decompose().map((x) => g(x));
  if (partes.length === 1) return s;
  return g(motor.Manifold.union(partes.filter((x) => x.volume() > FARELO_MM3)));
}

function montarVaso(motor: Motor, p: Vaso, qualidade: Qualidade, g: Guardar) {
  const { Manifold } = motor;
  // A arte precisa de pontos bem juntos: cerca de um a cada 0,8 mm.
  const fino = qualidade === 'final' ? 1 : 0.5;
  const seg = p.arte
    ? 4 * Math.round((Math.min(520, Math.max(280, p.diametroTopoMm * 4)) * fino) / 4)
    : divisoes(p, qualidade);
  const segInterno = qualidade === 'final' ? 180 : 96;
  const camadasInternas = qualidade === 'final' ? 96 : 48;
  const camadas = p.arte
    ? Math.max(camadasInternas, Math.round((p.alturaMm / 0.8) * fino))
    : camadasInternas;
  const arte = mapaDeArte(p, seg, camadas);
  const H = p.alturaMm;
  const rad = (p.torcaoGraus * Math.PI) / 180;
  const externo: Anel[] = [];
  const interno: Anel[] = [];
  const t0 = p.fundoMm / H;
  const redondo = p.formato === 'redondo';
  for (let i = 0; i <= camadasInternas; i++) {
    const t = t0 + (1 - t0) * (i / camadasInternas);
    const r = raioInterno(p, t);
    if (r <= p.furos.diametroMm)
      throw new MedidaImpossivel('Cavidade pequena demais para estas medidas');
    // Por dentro só acompanha a torção quando o contorno não é redondo.
    interno.push({ z: t * H, giro: redondo ? 0 : rad * t, r: (a) => raioDeDentro(p, t, a) });
  }
  // Passa da borda para o corte ficar limpo, e das orelhas para nada invadir a boca do vaso.
  interno.push({
    z: H + (temEnfeites(p) ? 300 : 1),
    giro: redondo ? 0 : rad,
    r: (a) => raioDeDentro(p, 1, a),
  });
  for (let i = 0; i <= camadas; i++) {
    const t = i / camadas;
    externo.push({ z: t * H, giro: rad * t, r: (a) => raioExterno(p, t, a) - (arte?.(t, a) ?? 0) });
  }

  const vazio = g(solido(motor, interno, segInterno));
  let corpo = g(g(solido(motor, externo, seg)).subtract(vazio));
  const { quantidade, diametroMm } = p.furos;
  const orbita = orbitaDosFuros(p);
  for (let k = 0; k < quantidade; k++) {
    const a = (k / quantidade) * TAU;
    const furo = g(Manifold.cylinder(p.fundoMm + 2, diametroMm / 2, diametroMm / 2, 48));
    corpo = g(corpo.subtract(g(furo.translate([orbita * Math.cos(a), orbita * Math.sin(a), -1]))));
  }
  const enfeites = montarEnfeites(motor, p, qualidade, g);
  const cabeca = enfeites ? semLascas(motor, g(corpo.add(g(enfeites.subtract(vazio)))), g) : corpo;
  const figura = montarCorpo(motor, p, qualidade, g);
  if (!figura) return { corpo, vaso: cabeca, vazioMm3: 0 };
  const inteira = semLascas(motor, g(figura.add(g(cabeca.translate([0, 0, alturaDoCorpo(p)])))), g);
  return { corpo, vaso: inteira, vazioMm3: volumeVazio(figura) };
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
  const c = maiorContorno(p);
  return (
    Math.max(
      (p.diametroBaseMm / 2) * c + FOLGA_PRATINHO_MM,
      corpo * c + alcanceEmbaixo(p, dentroDoPrato) + ENCAIXE_PRATINHO_MM,
    ) + p.paredeMm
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
  /** O vaso sem os enfeites, que só acrescentam material: é nele que se mede a parede. */
  corpo: Malha;
  pratinho: Malha | null;
  /** Parte de dentro do corpo que sai quase vazia da impressora; não entra no peso. */
  vazioMm3: number;
}

/** Com `cortar`, devolve só a metade de trás, para mostrar a parede e o fundo por dentro. */
export function criarPecas(
  motor: Motor,
  p: Vaso,
  { qualidade = 'final', cortar = false }: { qualidade?: Qualidade; cortar?: boolean } = {},
): Pecas {
  return comLimpeza((g) => {
    const fechar = (s: Solido) => extrairMalha(cortar ? g(s.trimByPlane([0, 1, 0], 0)) : s);
    const { corpo, vaso, vazioMm3 } = montarVaso(motor, p, qualidade, g);
    const malha = fechar(vaso);
    return {
      vaso: malha,
      vazioMm3,
      corpo: corpo === vaso ? malha : fechar(corpo),
      pratinho: temPratinho(p) ? fechar(montarPratinho(motor, p, qualidade, g)) : null,
    };
  });
}
