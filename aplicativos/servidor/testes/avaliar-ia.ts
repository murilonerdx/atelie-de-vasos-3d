import { criarOllama } from '../src/ia/modelo.ts';
import { avaliar } from './avaliar.ts';

const inicio = Date.now();
const r = await avaliar(process.argv[2] === 'palavras' ? null : criarOllama(), console.log);
console.log(
  `${r.certos} de ${r.total} corretos; ${r.doModelo} respondidos pelo modelo; ${Math.round((Date.now() - inicio) / 1000)} s`,
);
