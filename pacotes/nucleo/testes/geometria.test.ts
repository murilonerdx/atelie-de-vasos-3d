import { AREA_UTIL_PADRAO, esquemaVaso, FAIXAS, type Vaso } from '@atelie/contratos';
import { strFromU8, unzipSync } from 'fflate';
import { beforeAll, describe, expect, test } from 'vitest';
import referencia from '../../../testes/referencia/vasos.json' with { type: 'json' };
import {
  balancoMaximo,
  carregarMotor,
  conferir,
  corrigir,
  criarPecas,
  ehCorrecao,
  exportar3MF,
  exportarSTL,
  type Malha,
  type Motor,
  medirCaixa,
  raioNominal,
  raioPratinho,
} from '../src/index.ts';

let motor: Motor;
beforeAll(async () => {
  motor = await carregarMotor();
});
const vaso = (x: object = {}) => esquemaVaso.parse(x);
const area = AREA_UTIL_PADRAO;
const situacao = (v: Vaso, nome: string) =>
  conferir(motor, v, area).conferencia.find((c) => c.verificacao === nome)?.resultado;

/** Reconstrói o sólido a partir do arquivo exportado, como faria o programa do fornecedor. */
function reabrir(vertices: number[], triangulos: number[]) {
  const s = new motor.Manifold(
    new motor.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(vertices),
      triVerts: new Uint32Array(triangulos),
    }),
  );
  return { estado: s.status(), volume: s.volume(), furos: s.genus() };
}
function ler3MF(dados: Uint8Array) {
  const xml = strFromU8(unzipSync(dados)['3D/3dmodel.model'] as Uint8Array);
  const v = [...xml.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)];
  const t = [...xml.matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)];
  const plano = (m: RegExpExecArray[]) => m.flatMap((x) => x.slice(1, 4).map(Number));
  return { xml, ...reabrir(plano(v), plano(t)) };
}
function lerSTL(dados: Uint8Array) {
  const dv = new DataView(dados.buffer);
  const ids = new Map<string, number>();
  const v: number[] = [];
  const t: number[] = [];
  for (let i = 0; i < dv.getUint32(80, true); i++)
    for (let k = 0; k < 3; k++) {
      const p = [0, 4, 8].map((e) => dv.getFloat32(84 + i * 50 + 12 + k * 12 + e, true));
      const chave = p.join();
      if (!ids.has(chave)) {
        ids.set(chave, ids.size);
        v.push(...p);
      }
      t.push(ids.get(chave) as number);
    }
  return reabrir(v, t);
}

describe('casos aprovados da seção 7.2', () => {
  test.each(referencia.vasos)('$nome', ({ parametros, volumeCm3, balancoGraus, furos }) => {
    const { vaso: m } = criarPecas(motor, vaso(parametros));
    expect(Math.abs(m.volumeMm3 / 1000 / volumeCm3 - 1)).toBeLessThan(0.01);
    expect(Math.abs(balancoMaximo(m) - balancoGraus)).toBeLessThan(0.5);
    expect(m).toMatchObject({ furos, corpos: 1, fechado: true });
  });

  test('pratinho', () => {
    const m = criarPecas(motor, vaso()).pratinho as Malha;
    expect(Math.abs(m.volumeMm3 / 1000 / referencia.pratinho.volumeCm3 - 1)).toBeLessThan(0.01);
    expect(balancoMaximo(m)).toBeLessThan(0.5);
    expect(m).toMatchObject({ furos: 0, corpos: 1, fechado: true });
  });

  test('"aberto" reprova pelo balanço e os outros passam', () => {
    for (const { nome, parametros } of referencia.vasos)
      expect([nome, conferir(motor, vaso(parametros), area).resultado]).toEqual([
        nome,
        nome === 'aberto' ? 'reprovado' : 'aprovado',
      ]);
  });

  test('a parede medida respeita o pedido', () => {
    for (const { parametros } of referencia.vasos) {
      const r = conferir(motor, vaso(parametros), area);
      expect(r.medidas?.paredeMm).toBeGreaterThan(1.99);
    }
  });
});

describe('medidas', () => {
  test('a peça sai com o tamanho pedido', () => {
    const { vaso: m } = criarPecas(motor, vaso({ barrigaMm: 0, textura: { tipo: 'lisa' } }));
    const c = medirCaixa(m);
    expect(c.alturaMm).toBeCloseTo(100, 3);
    expect(c.larguraMm).toBeCloseTo(100, 1);
  });

  test('60 repetições chegam ao relevo pedido', () => {
    const v = vaso({
      barrigaMm: 0,
      torcaoGraus: 0,
      textura: { tipo: 'ondas', quantidade: 60, profundidadeMm: 2.5 },
    });
    const { vertices } = criarPecas(motor, v).vaso;
    const raios: number[] = [];
    for (let i = 0; i < vertices.length; i += 3)
      if ((vertices[i + 2] as number) === 0)
        raios.push(Math.hypot(vertices[i] as number, vertices[i + 1] as number));
    const fora = raios.filter((r) => r > 20);
    expect(Math.max(...fora)).toBeCloseTo(35, 2);
    expect(Math.min(...fora)).toBeCloseTo(32.5, 2);
  });
});

describe('conferência', () => {
  test('furos que se encostam reprovam', () => {
    expect(situacao(vaso({ furos: { quantidade: 7, diametroMm: 15 } }), 'furos')).toBe('reprovado');
  });
  test('cachepô, furo pequeno e parede fina pedem atenção', () => {
    expect(situacao(vaso({ furos: { quantidade: 0 } }), 'furos')).toBe('atencao');
    expect(situacao(vaso({ furos: { diametroMm: 5 } }), 'furos')).toBe('atencao');
    expect(situacao(vaso({ paredeMm: 1.6 }), 'parede')).toBe('aprovado');
  });
  test('o tamanho conta a curva do corpo e o pratinho', () => {
    const curvo = vaso({ diametroTopoMm: 200, diametroBaseMm: 180, barrigaMm: 20, alturaMm: 200 });
    expect(situacao(curvo, 'tamanho')).toBe('reprovado');
    const largo = { diametroTopoMm: 200, diametroBaseMm: 200, barrigaMm: 0, paredeMm: 5 };
    expect(situacao(vaso(largo), 'tamanho')).toBe('reprovado');
    expect(situacao(vaso({ ...largo, pratinho: false }), 'tamanho')).toBe('aprovado');
  });
  test('base estreita reprova', () => {
    const v = vaso({ diametroBaseMm: 40, diametroTopoMm: 150, alturaMm: 200, barrigaMm: 0 });
    expect(situacao(v, 'estabilidade')).toBe('reprovado');
  });
  test('vaso estreito demais vira aviso, e não erro', () => {
    const r = conferir(motor, vaso({ diametroBaseMm: 35, barrigaMm: -20 }), area);
    expect(r).toMatchObject({ resultado: 'reprovado', pecas: null });
  });

  test('cada botão de correção resolve um caso típico', () => {
    const casos: [object, string][] = [
      [{ alturaMm: 40, diametroBaseMm: 60, diametroTopoMm: 160, barrigaMm: 0 }, 'balanco'],
      [{ furos: { quantidade: 7, diametroMm: 15 } }, 'furos'],
      [{ furos: { quantidade: 0 } }, 'furos'],
      [{ furos: { diametroMm: 5 } }, 'furos'],
      [{ diametroTopoMm: 210, diametroBaseMm: 200, barrigaMm: 30, alturaMm: 240 }, 'tamanho'],
      [{ diametroBaseMm: 40, diametroTopoMm: 150, alturaMm: 200, barrigaMm: 0 }, 'estabilidade'],
      [{ diametroBaseMm: 35, barrigaMm: -20 }, 'solido'],
    ];
    for (const [x, nome] of casos) {
      const item = conferir(motor, vaso(x), area).conferencia.find((c) => c.verificacao === nome);
      expect(item?.correcoes.length).toBeGreaterThan(0);
      for (const { id } of item?.correcoes ?? []) {
        if (!ehCorrecao(id)) throw new Error(id);
        const r = corrigir(motor, vaso(x), item?.verificacao ?? 'solido', id, area);
        expect([nome, id, r.resolvido]).toEqual([nome, id, true]);
        expect(esquemaVaso.safeParse(r.vaso).success).toBe(true);
      }
    }
  });
});

test('arquivos reabertos têm o mesmo volume e os mesmos furos', () => {
  const v = vaso({ textura: { tipo: 'canelada', quantidade: 20 }, furos: { quantidade: 3 } });
  const pecas = criarPecas(motor, v);
  for (const m of [pecas.vaso, pecas.pratinho as Malha]) {
    const a = ler3MF(exportar3MF(m, 'Vaso <1> & "2"'));
    const b = lerSTL(exportarSTL(m));
    expect(a.xml).toContain('unit="millimeter"');
    expect(a.xml).toContain('Vaso &lt;1&gt; &amp; &quot;2&quot;');
    for (const r of [a, b]) {
      expect(r).toMatchObject({ estado: 'NoError', furos: m.furos });
      expect(Math.abs(r.volume / m.volumeMm3 - 1)).toBeLessThan(0.001);
    }
  }
});

test('qualquer combinação dentro das faixas é conferida, e o que passa é fabricável', () => {
  let s = 7;
  const sorte = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const texturas = ['lisa', 'ondas', 'canelada', 'facetas'] as const;
  let aprovados = 0;
  for (let i = 0; i < 40; i++) {
    const n = (c: keyof typeof FAIXAS) => {
      const { min, max, inteiro } = FAIXAS[c];
      const x = min + (max - min) * sorte();
      return inteiro ? Math.round(x) : x;
    };
    const v = vaso({
      alturaMm: n('alturaMm'),
      diametroTopoMm: n('diametroTopoMm'),
      diametroBaseMm: n('diametroBaseMm'),
      barrigaMm: n('barrigaMm'),
      torcaoGraus: n('torcaoGraus'),
      textura: {
        tipo: texturas[Math.floor(sorte() * 4)],
        quantidade: n('textura.quantidade'),
        profundidadeMm: n('textura.profundidadeMm'),
      },
      paredeMm: n('paredeMm'),
      fundoMm: n('fundoMm'),
      furos: { quantidade: n('furos.quantidade'), diametroMm: n('furos.diametroMm') },
    });
    const r = conferir(motor, v, area, 'previa');
    if (r.resultado === 'reprovado') continue;
    aprovados++;
    expect(r.pecas?.vaso).toMatchObject({ corpos: 1, furos: v.furos.quantidade });
    expect(r.medidas?.paredeMm).toBeGreaterThan(1.19);
  }
  expect(aprovados).toBeGreaterThan(3);
});

test('o vaso que abre cedo ganha um pratinho em que ele assenta', () => {
  const v = vaso({ alturaMm: 70, diametroTopoMm: 105, diametroBaseMm: 78, barrigaMm: 13 });
  const naBorda = raioNominal(v, 9 / v.alturaMm);
  expect(naBorda).toBeGreaterThan(v.diametroBaseMm / 2 + 6); // travaria no pratinho comum
  expect(raioPratinho(v) - v.paredeMm).toBeGreaterThanOrEqual(naBorda + 1.9);
  expect(raioPratinho(vaso({}))).toBe(43); // o caso comum não muda
});
