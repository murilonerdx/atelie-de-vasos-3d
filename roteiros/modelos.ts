// Gera as fotos da galeria de modelos: node roteiros/modelos.ts [pasta] [ids...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { AREA_UTIL_PADRAO, MODELOS } from '@atelie/contratos';
import { carregarMotor, codificarPNG, conferir, corDeHex, desenhar } from '@atelie/nucleo';

const [pasta = 'aplicativos/web/public/modelos', ...ids] = process.argv.slice(2);
const CORES = {
  inteiros: '#d9a07c',
  espirituais: '#c9b18a',
  bichos: '#e0a37e',
  temas: '#86a3a0',
  festas: '#cf5b4a',
  formatos: '#7fa08a',
  classicos: '#8c9fc4',
};
mkdirSync(pasta, { recursive: true });
const motor = await carregarMotor();
for (const m of MODELOS) {
  if (ids.length > 0 && !ids.includes(m.id)) continue;
  const inicio = Date.now();
  const r = conferir(motor, m.vaso, AREA_UTIL_PADRAO);
  const ruins = r.conferencia.filter((c) => c.resultado !== 'aprovado');
  console.log(m.id, r.resultado, `${Date.now() - inicio} ms`, JSON.stringify(ruins));
  if (!r.pecas) continue;
  const foto = desenhar([{ malha: r.pecas.vaso, cor: corDeHex(CORES[m.categoria]) }], {
    largura: 360,
    altura: 360,
    elevacao: m.categoria === 'formatos' ? 42 : 14,
  });
  writeFileSync(`${pasta}/${m.id}.png`, codificarPNG(foto));
}
