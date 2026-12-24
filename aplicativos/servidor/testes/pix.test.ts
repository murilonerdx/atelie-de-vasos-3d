import { expect, test } from 'vitest';
import { cnpjValido, cpfValido, crc16, gerarPix, normalizarChavePix } from '../src/pix.ts';

const dados = {
  pixChave: '123e4567-e12b-12d1-a456-426655440000',
  pixNome: 'Fulano de Tal',
  pixCidade: 'BRASILIA',
};

test('bate com o exemplo do manual do BR Code', () => {
  expect(gerarPix(dados)).toBe(
    '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000' +
      '5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D',
  );
});

test('CRC16 bate com o vetor de conferência do padrão', () => {
  expect(crc16('123456789')).toBe('29B1');
});

test('leva valor, código do pedido e nome sem acento, no tamanho máximo', () => {
  const p = gerarPix(
    { ...dados, pixNome: 'José Conceição da Silva Sauro Neto', pixCidade: 'São João del-Rei/MG' },
    { valorCentavos: 8290, txid: 'PED-7K3QXZ' },
  );
  expect(p).toContain('540582.90');
  expect(p).toContain('0509PED7K3QXZ');
  expect(p).toContain('5925Jose Conceicao da Silva S');
  expect(p?.slice(-4)).toBe(crc16(p?.slice(0, -4) ?? ''));
});

test('reconhece os tipos de chave e recusa o que é ambíguo', () => {
  expect(normalizarChavePix('529.982.247-25')).toBe('52998224725');
  expect(normalizarChavePix('11.222.333/0001-81')).toBe('11222333000181');
  expect(normalizarChavePix('+55 (11) 98765-4321')).toBe('+5511987654321');
  expect(normalizarChavePix('Nome@Exemplo.com')).toBe('nome@exemplo.com');
  expect(normalizarChavePix('12.ABC.345/01DE-35')).toBe('12ABC34501DE35'); // CNPJ com letras
  expect(normalizarChavePix('12.ABC.345/01DE-36')).toBeNull();
  expect(normalizarChavePix('11987654321')).toBeNull(); // celular sem +55
  expect(normalizarChavePix('')).toBeNull();
  expect(cpfValido('11111111111')).toBe(false);
  expect(cnpjValido('11222333000180')).toBe(false);
});

test('sem os dados do dono não existe Pix', () => {
  expect(gerarPix({ pixChave: '', pixNome: '', pixCidade: '' }, { valorCentavos: 100 })).toBeNull();
});
