import { z } from 'zod';

/** Mensagem simples para qualquer limite que não tenha texto próprio. */
z.config({
  customError: (e) => {
    const n = (x: unknown) => Number(x).toLocaleString('pt-BR');
    if (e.code === 'too_small')
      return e.origin === 'string' ? 'Preencha este campo.' : `Use ${n(e.minimum)} ou mais.`;
    if (e.code === 'too_big')
      return e.origin === 'string'
        ? `Use até ${n(e.maximum)} letras.`
        : `Use ${n(e.maximum)} ou menos.`;
    if (e.code === 'invalid_type' && e.expected === 'int') return 'Use um número inteiro.';
    return 'Confira este valor.';
  },
});
