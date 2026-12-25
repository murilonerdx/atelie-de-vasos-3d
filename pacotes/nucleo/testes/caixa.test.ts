import { esquemaCaixa } from '@atelie/contratos';
import { describe, expect, test } from 'vitest';
import { calcularCaixa, dobrarCaixa, type Molde, svgDaCaixa } from '../src/index.ts';

const vaso = { larguraMm: 120, profundidadeMm: 110, alturaMm: 150 };
const caixas = (['abas', 'tampa'] as const).flatMap((tipo) =>
  [0.5, 3, 7].map((papelaoMm) => ({ tipo, papelaoMm })),
);
/** Extremos, em cada eixo, dos painéis escolhidos. */
const limites = (m: Molde, t: number, ids?: RegExp) => {
  const eixos = [0, 1, 2].map(() => [Infinity, -Infinity] as [number, number]);
  for (const f of dobrarCaixa(m, t))
    if (!ids || ids.test(f.id))
      f.vertices.forEach((v, i) => {
        const e = eixos[i % 3] as [number, number];
        e[0] = Math.min(e[0], v);
        e[1] = Math.max(e[1], v);
      });
  return eixos as [[number, number], [number, number], [number, number]];
};
const tamanho = ([a, b]: [number, number]) => b - a;

describe.each(caixas)('caixa $tipo com papelão de $papelaoMm mm', (opcoes) => {
  const m = calcularCaixa(esquemaCaixa.parse({ ...vaso, ...opcoes, folgaMm: 15 }));
  const e = opcoes.papelaoMm;

  test('o vão de dentro é o vaso mais a folga dos dois lados', () => {
    expect(m.dentro).toEqual({ larguraMm: 150, profundidadeMm: 140, alturaMm: 180 });
  });

  test('aberta fica plana e do tamanho do papelão', () => {
    const [x, y, z] = limites(m, 0);
    expect(tamanho(x)).toBeCloseTo(m.larguraMm, 1);
    expect(tamanho(y)).toBeCloseTo(m.alturaMm, 1);
    expect(tamanho(z)).toBeCloseTo(e, 2);
  });

  test('fechada tem o tamanho de fora calculado', () => {
    const [x, y, z] = limites(m, 1);
    const [largo, fundo, alto] = m.fundo.cima === 'y' ? [x, z, y] : [x, y, z];
    expect(Math.abs(tamanho(largo) - m.fora.larguraMm)).toBeLessThan(e + 1);
    expect(Math.abs(tamanho(fundo) - m.fora.profundidadeMm)).toBeLessThan(e + 1);
    expect(Math.abs(tamanho(alto) - m.fora.alturaMm)).toBeLessThan(2 * e + 1);
  });

  test('fechada, nenhuma face invade o lugar do vaso', () => {
    const [cx, cy, cz] = m.fundo.centro;
    const [l, p, a] = [vaso.larguraMm / 2, vaso.profundidadeMm / 2, vaso.alturaMm];
    // Com 15 mm de folga, o vaso fica no meio da altura.
    const caixa =
      m.fundo.cima === 'y'
        ? [
            [cx - l, cx + l],
            [cy + 14, cy + 14 + a],
            [cz - p, cz + p],
          ]
        : [
            [cx - l, cx + l],
            [cy - p, cy + p],
            [cz + 14, cz + 14 + a],
          ];
    for (const f of dobrarCaixa(m, 1)) {
      const eixos = [0, 1, 2].map((k) => {
        const v = f.vertices.filter((_, i) => i % 3 === k);
        return [Math.min(...v), Math.max(...v)] as const;
      });
      const invade = eixos.every(
        ([de, ate], k) => de < (caixa[k]?.[1] ?? 0) && ate > (caixa[k]?.[0] ?? 0),
      );
      expect(invade, f.id).toBe(false);
    }
  });

  test('cada dobra liga dois painéis e não é cortada', () => {
    expect(m.dobras).toHaveLength(m.paineis.filter((p) => p.pai).length);
    const texto = JSON.stringify(m.cortes);
    for (const d of m.dobras) expect(texto).not.toContain(JSON.stringify(d));
  });
});

test('na caixa de envio, os quatro lados fecham e as abas de fora se encontram', () => {
  const m = calcularCaixa(esquemaCaixa.parse(vaso));
  const [, , z] = limites(m, 1, /^lado[02]$/);
  expect(tamanho(z)).toBeCloseTo(m.fora.profundidadeMm, 1);
  const frente = limites(m, 1, /^lado0-cima$/)[2];
  const costas = limites(m, 1, /^lado2-cima$/)[2];
  expect(costas[0] - frente[1]).toBeGreaterThanOrEqual(0);
  expect(costas[0] - frente[1]).toBeLessThan(3);
});

test('o molde sai em milímetros reais, com corte e dobra separados', () => {
  const m = calcularCaixa(esquemaCaixa.parse(vaso));
  const svg = svgDaCaixa(m);
  expect(svg).toContain(`width="${Math.round((m.larguraMm + 4) * 100) / 100}mm"`);
  expect(svg).toMatch(/id="corte".*id="dobra"/);
  expect(svg).not.toContain('NaN');
});
