import {
  AREA_UTIL_PADRAO,
  ESTILOS_ARTE,
  esquemaFoto,
  esquemaVaso,
  FORMAS,
  inventar,
  PAREDE_FORMA_LIVRE_MM,
  PLANTAS,
  SILHUETAS,
} from '@atelie/contratos';
import { describe, expect, test } from 'vitest';
import { carregarMotor, conferir, inventarAprovado, montarPlanta } from '../src/index.ts';

const motor = await carregarMotor();
const area = AREA_UTIL_PADRAO;
const liso = {
  diametroBaseMm: 82,
  barrigaMm: 7,
  torcaoGraus: 0,
  textura: { tipo: 'lisa' as const },
};

test.each(Object.keys(ESTILOS_ARTE))('desenho %s dá para imprimir', (estilo) => {
  const vaso = esquemaVaso.parse({ ...liso, arte: { estilo, semente: 7 } });
  const r = conferir(motor, vaso, area);
  expect(r.resultado).toBe('aprovado');
  expect(r.pecas?.vaso.corpos).toBe(1);
});

test.each(Object.keys(SILHUETAS))('silhueta %s sai em uma peça só', (silhueta) => {
  const r = conferir(motor, esquemaVaso.parse({ ...liso, silhueta }), area);
  expect(r.resultado).not.toBe('reprovado');
  expect(r.pecas?.vaso.corpos).toBe(1);
});

test.each(Object.keys(FORMAS))('jeito %s sai em uma peça só e com parede firme', (tipo) => {
  const forma = { tipo, forca: 0.6 };
  const r = conferir(
    motor,
    esquemaVaso.parse({ ...liso, forma, paredeMm: PAREDE_FORMA_LIVRE_MM }),
    area,
  );
  expect(r.resultado).not.toBe('reprovado');
  expect(r.pecas?.vaso.corpos).toBe(1);
  expect(r.medidas?.paredeMm).toBeGreaterThan(1.6);
});

test('outro sorteio muda a peça, e o mesmo repete', () => {
  const volume = (sorteio: number) =>
    conferir(motor, esquemaVaso.parse({ ...liso, forma: { tipo: 'pedra', sorteio } }), area).pecas
      ?.vaso.volumeMm3;
  expect(volume(3)).toBe(volume(3));
  expect(volume(3)).not.toBe(volume(4));
});

describe('inventor', () => {
  test('a mesma semente repete a ideia, e outra semente muda', () => {
    expect(inventar('zen', 5)).toEqual(inventar('zen', 5));
    expect(inventar('zen', 5).vaso).not.toEqual(inventar('zen', 6).vaso);
  });
  test('só entrega vaso aprovado, também nas ramificações', () => {
    const um = inventarAprovado(motor, { estetica: null, mae: null, semente: 11, area });
    expect(um?.resultado).toBe('aprovado');
    const ramo = inventarAprovado(motor, {
      estetica: null,
      mae: um?.invencao ?? null,
      semente: 12,
      area,
    });
    expect(ramo?.resultado).toBe('aprovado');
    expect(ramo?.invencao.vaso).not.toEqual(um?.invencao.vaso);
  });
});

test('foto vira relevo: mais claro, mais material', () => {
  const lado = 32;
  const comTom = (tom: number) => {
    const foto = esquemaFoto.parse({
      colunas: lado,
      linhas: lado,
      tons: Buffer.alloc(lado * lado, tom).toString('base64'),
      moldura: 'sem',
    });
    return conferir(motor, esquemaVaso.parse({ ...liso, fotos: [foto] }), area);
  };
  const [claro, escuro] = [comTom(255), comTom(0)];
  expect(claro.resultado).toBe('aprovado');
  expect(claro.pecas?.vaso.volumeMm3).toBeGreaterThan(escuro.pecas?.vaso.volumeMm3 ?? Infinity);
});

test('as plantas de exemplo têm pontos válidos', () => {
  for (const planta of Object.keys(PLANTAS) as (keyof typeof PLANTAS)[])
    for (const { malha } of montarPlanta(planta, 40)) {
      expect(malha.vertices.every(Number.isFinite)).toBe(true);
      expect(malha.triangulos.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(
        malha.vertices.length / 3,
      );
    }
});
