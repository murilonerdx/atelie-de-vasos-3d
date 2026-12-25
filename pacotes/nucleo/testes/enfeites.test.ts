import { AREA_UTIL_PADRAO, esquemaVaso, FORMATOS, MODELOS } from '@atelie/contratos';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  alturaDoCorpo,
  carregarMotor,
  codificarPNG,
  conferir,
  criarPecas,
  lerPNG,
  type Malha,
  type Motor,
  tracarLogo,
} from '../src/index.ts';

let motor: Motor;
beforeAll(async () => {
  motor = await carregarMotor();
});

const LISA = { tipo: 'lisa', quantidade: 16, profundidadeMm: 0 } as const;
const solido = ({ vertices, triangulos }: Malha) => {
  const mesh = new motor.Mesh({ numProp: 3, vertProperties: vertices, triVerts: triangulos });
  mesh.merge();
  return new motor.Manifold(mesh);
};

describe('modelos prontos', () => {
  it.each(MODELOS.map((m) => [m.id, m.vaso] as const))('%s pode ser impresso', (_, vaso) => {
    const r = conferir(motor, vaso, AREA_UTIL_PADRAO);
    expect(r.conferencia.filter((c) => c.resultado !== 'aprovado')).toEqual([]);
    expect(r.pecas?.vaso.corpos).toBe(1);
  });

  it.each(MODELOS.filter((m) => m.vaso.pratinho).map((m) => [m.id, m.vaso] as const))(
    '%s assenta no pratinho sem encostar na borda',
    (_, vaso) => {
      const { vaso: v, pratinho } = criarPecas(motor, vaso, { qualidade: 'previa' });
      if (!pratinho) return;
      const apoiado = solido(v).translate([0, 0, vaso.fundoMm + 2.01]);
      expect(apoiado.intersect(solido(pratinho)).volume()).toBeLessThan(0.5);
    },
  );
});

describe('corpo inteiro', () => {
  it('deixa a água descer do vaso até a mesa e sair por trás', () => {
    for (const { id, vaso } of MODELOS.filter((m) => m.vaso.corpo !== 'nenhum')) {
      const inteira = solido(criarPecas(motor, vaso, { qualidade: 'previa' }).vaso);
      const canal = motor.Manifold.cylinder(alturaDoCorpo(vaso) + vaso.fundoMm + 2, 2, 2, 24);
      const saida = motor.Manifold.cube([2, 120, 2]).translate([-1, 0, 0.1]);
      expect(inteira.intersect(canal).volume(), `${id}: canal`).toBeLessThan(0.01);
      expect(inteira.intersect(saida).volume(), `${id}: saída`).toBeLessThan(0.01);
    }
  });

  it('não cobra o miolo vazio e não leva pratinho', () => {
    const p = esquemaVaso.parse({
      ...MODELOS.find((m) => m.vaso.corpo !== 'nenhum')?.vaso,
      pratinho: true,
    });
    const r = conferir(motor, p, AREA_UTIL_PADRAO);
    expect(r.pecas?.pratinho).toBeNull();
    expect(r.medidas?.volumeVasoMm3).toBeLessThan((r.pecas?.vaso.volumeMm3 ?? 0) * 0.8);
  });
});

describe('nome', () => {
  it('acrescenta material sem fechar os furos nem afinar a parede', () => {
    const base = { textura: LISA, torcaoGraus: 0 } as const;
    const sem = conferir(motor, esquemaVaso.parse(base), AREA_UTIL_PADRAO);
    const com = conferir(
      motor,
      esquemaVaso.parse({ ...base, nome: { texto: 'José ♥' } }),
      AREA_UTIL_PADRAO,
    );
    expect(com.resultado).toBe('aprovado');
    expect(com.pecas?.vaso.volumeMm3).toBeGreaterThan((sem.pecas?.vaso.volumeMm3 ?? 0) + 50);
    expect(com.medidas?.paredeMm).toBeCloseTo(sem.medidas?.paredeMm ?? 0, 2);
  });

  it.each(Object.keys(FORMATOS))('cabe em um vaso %s', (formato) => {
    const p = esquemaVaso.parse({ formato, textura: LISA, nome: { texto: 'Conceição & João' } });
    const r = conferir(motor, p, AREA_UTIL_PADRAO);
    expect(r.resultado).not.toBe('reprovado');
    expect(r.pecas?.vaso.corpos).toBe(1);
  });
});

describe('medida do balanço', () => {
  it('continua reprovando um enfeite que ficaria no ar', () => {
    const vaso = esquemaVaso.parse({ alturaMm: 60, diametroTopoMm: 200, diametroBaseMm: 60 });
    expect(conferir(motor, vaso, AREA_UTIL_PADRAO).resultado).toBe('reprovado');
  });
});

describe('logo', () => {
  const anel = (() => {
    const n = 200;
    const rgba = new Uint8Array(n * n * 4).fill(255);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x - 100, y - 100);
        if (d < 80 && d > 45) rgba.set([20, 60, 40, 255], (y * n + x) * 4);
      }
    return { largura: n, altura: n, rgba };
  })();

  it('traça um anel com o furo do meio, e o PNG lido dá o mesmo desenho', () => {
    const contornos = tracarLogo(anel);
    expect(contornos).toHaveLength(2);
    expect(tracarLogo(lerPNG(codificarPNG({ ...anel, pxPorMm: 1 })))).toEqual(contornos);
    const r = conferir(
      motor,
      esquemaVaso.parse({ textura: LISA, logo: { contornos } }),
      AREA_UTIL_PADRAO,
    );
    expect(r.resultado).toBe('aprovado');
  });

  it('recusa imagem sem desenho', () => {
    expect(tracarLogo({ ...anel, rgba: new Uint8Array(200 * 200 * 4).fill(255) })).toBeNull();
  });
});
