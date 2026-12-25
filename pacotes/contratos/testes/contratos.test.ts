import { describe, expect, test } from 'vitest';
import {
  conferirMudanca,
  ehCachepo,
  esquemaConferencia,
  esquemaVaso,
  FAIXAS,
  resultadoGeral,
  VERIFICACOES,
} from '../src/index.ts';

describe('vaso', () => {
  test('objeto vazio vira o vaso padrão da seção 6', () => {
    expect(esquemaVaso.parse({})).toEqual({
      versaoEsquema: 1,
      alturaMm: 100,
      diametroTopoMm: 100,
      diametroBaseMm: 70,
      barrigaMm: 6,
      torcaoGraus: 60,
      textura: { tipo: 'ondas', quantidade: 16, profundidadeMm: 2.5 },
      paredeMm: 2,
      fundoMm: 3,
      furos: { quantidade: 1, diametroMm: 8 },
      pratinho: true,
      ambiente: 'interno',
      formato: 'redondo',
      corpo: 'nenhum',
      forma: { tipo: 'certinha', forca: 1, sorteio: 1 },
      silhueta: 'simples',
      arte: null,
      fotos: [],
      enfeites: [],
      nome: { texto: '', angulo: 0, altura: 50, tamanho: 28, letra: 'cursiva' },
      logo: null,
    });
  });

  const montar = (campo: string, valor: unknown) => {
    const [a = '', b] = campo.split('.');
    return b ? { [a]: { [b]: valor } } : { [a]: valor };
  };

  test.each(Object.entries(FAIXAS))('%s aceita os limites e recusa fora deles', (campo, f) => {
    const aceita = (v: unknown) => esquemaVaso.safeParse(montar(campo, v)).success;
    expect([aceita(f.min), aceita(f.max)]).toEqual([true, true]);
    expect([aceita(f.min - 1), aceita(f.max + 1)]).toEqual([false, false]);
    expect([aceita(Number.NaN), aceita(String(f.padrao))]).toEqual([false, false]);
    expect(aceita(f.min + 0.5)).toBe(!f.inteiro);
  });

  test('recusa campo desconhecido e versão futura', () => {
    expect(esquemaVaso.safeParse({ preco: 10 }).success).toBe(false);
    expect(esquemaVaso.safeParse({ versaoEsquema: 2 }).success).toBe(false);
  });

  test('sem furo é cachepô', () => {
    expect(ehCachepo(esquemaVaso.parse({ furos: { quantidade: 0 } }))).toBe(true);
    expect(ehCachepo(esquemaVaso.parse({}))).toBe(false);
  });
});

describe('conferência', () => {
  const itens = VERIFICACOES.map((verificacao) => ({
    verificacao,
    resultado: 'aprovado' as const,
    medido: null,
    mensagem: 'Tudo certo.',
    correcoes: [],
  }));

  test('exige as seis verificações, sem repetir', () => {
    expect(esquemaConferencia.safeParse(itens).success).toBe(true);
    expect(esquemaConferencia.safeParse(itens.slice(1)).success).toBe(false);
    expect(esquemaConferencia.safeParse([itens[1], ...itens.slice(1)]).success).toBe(false);
  });

  test('o pior item decide e lista vazia reprova', () => {
    const r = (...x: ('aprovado' | 'atencao' | 'reprovado')[]) =>
      resultadoGeral(x.map((resultado) => ({ resultado })));
    expect(r('aprovado', 'aprovado')).toBe('aprovado');
    expect(r('aprovado', 'atencao')).toBe('atencao');
    expect(r('atencao', 'reprovado')).toBe('reprovado');
    expect(r()).toBe('reprovado');
  });
});

describe('situação do pedido', () => {
  const pode = (...a: Parameters<typeof conferirMudanca>) => conferirMudanca(...a).permitida;

  test('avança uma etapa por vez', () => {
    expect(pode('novo', 'em_analise')).toBe(true);
    expect(pode('novo', 'pago')).toBe(false);
    expect(pode('pago', 'aprovado')).toBe(false);
  });

  test('cancelar depois do envio exige nota', () => {
    expect(pode('pago', 'cancelado')).toBe(true);
    expect(pode('enviado_ao_fornecedor', 'cancelado')).toBe(false);
    expect(pode('impresso', 'cancelado', '  ')).toBe(false);
    expect(pode('impresso', 'cancelado', 'Peça trincou')).toBe(true);
  });

  test('pedido encerrado não muda', () => {
    expect(pode('entregue', 'cancelado', 'nota')).toBe(false);
    expect(pode('cancelado', 'novo')).toBe(false);
  });
});
