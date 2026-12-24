import { expect, test } from 'vitest';
import {
  arredondarPara90,
  type Custos,
  calcularPreco,
  esquemaMudancaConfiguracoes,
  esquemaNovoPedido,
  lerNumero,
  limitarVaso,
} from '../src/index.ts';

const exemplo: Custos = {
  fornecedorCentavos: 2800,
  freteCentavos: 600,
  embalagemCentavos: 300,
  acabamentoMinutos: 15,
  valorHoraCentavos: 2400,
  plantaCentavos: 0,
  reservaPct: 5,
  margemPct: 40,
  taxasPct: 5,
};

test('exemplo da seção 10 dá R$ 82,90', () => {
  expect(calcularPreco(exemplo)).toEqual({
    custoDiretoCentavos: 4300,
    comReservaCentavos: 4515,
    calculadoCentavos: 8209,
    precoCentavos: 8290,
  });
});

test('arredonda só para cima, até ,90', () => {
  expect([8209, 8290, 8291, 90, 1].map(arredondarPara90)).toEqual([8290, 8290, 8390, 90, 90]);
});

test('recusa margem e taxas que somam 100% e centavos quebrados', () => {
  expect(() => calcularPreco({ ...exemplo, margemPct: 60, taxasPct: 40 })).toThrow();
  expect(() => calcularPreco({ ...exemplo, freteCentavos: 1.5 })).toThrow();
});

test('WhatsApp vira só números com 55', () => {
  const pedido = (whatsapp: string) =>
    esquemaNovoPedido.safeParse({
      nome: 'Ana',
      whatsapp,
      itens: [{ vaso: {}, cor: 'Areia', material: 'PETG', quantidade: 1 }],
    });
  expect(pedido('(11) 98765-4321').data?.whatsapp).toBe('5511987654321');
  expect(pedido('+55 11 98765-4321').data?.whatsapp).toBe('5511987654321');
  expect(pedido('98765-4321').success).toBe(false);
});

test('configurações recusam chave desconhecida', () => {
  expect(esquemaMudancaConfiguracoes.parse({ margemPct: 35 })).toEqual({ margemPct: 35 });
  expect(esquemaMudancaConfiguracoes.safeParse({ admin: true }).success).toBe(false);
});

test('valores exagerados da IA voltam para a faixa', () => {
  const v = limitarVaso({ alturaMm: 900, textura: { tipo: 'ondas', quantidade: 3.7 } });
  expect(v).toMatchObject({ alturaMm: 240, textura: { quantidade: 4, profundidadeMm: 2.5 } });
});

test('lê números escritos com vírgula ou com ponto', () => {
  const casos: [string, number | null][] = [
    ['24,50', 24.5],
    ['24.50', 24.5],
    ['7.5', 7.5],
    ['1.250', 1250],
    ['1.250,90', 1250.9],
    ['24', 24],
    ['', null],
    ['abc', null],
    ['-3', null],
  ];
  for (const [t, n] of casos) expect([t, lerNumero(t)]).toEqual([t, n]);
});
