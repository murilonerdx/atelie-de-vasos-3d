import { expect, test } from 'vitest';
import { lerTamanho } from '../src/index.ts';

test.each([
  ['12 por 15 cm', [120, 120, 150]],
  ['10x10x20', [100, 100, 200]],
  ['vaso de 15 cm de altura e 12 de largura', [120, 120, 150]],
  ['altura 15, largura 12, profundidade 9,5', [120, 95, 150]],
  ['12,5 cm de diâmetro e 14 de altura', [125, 125, 140]],
  ['110 mm x 95 mm x 160 mm', [110, 95, 160]],
  ['tem 100 mm de largura por 130 mm de altura', [100, 100, 130]],
])('entende "%s"', (frase, [larguraMm, profundidadeMm, alturaMm]) => {
  expect(lerTamanho(frase)).toEqual({ larguraMm, profundidadeMm, alturaMm });
});

test.each(['', 'um vaso bonito', '15 cm'])('não inventa tamanho em "%s"', (frase) => {
  expect(lerTamanho(frase)).toBeNull();
});
