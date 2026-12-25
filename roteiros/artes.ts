// Gera as fotos dos estilos de arte: node roteiros/artes.ts [pasta]
import { mkdirSync, writeFileSync } from 'node:fs';
import { AREA_UTIL_PADRAO, ESTILOS_ARTE, esquemaVaso } from '@atelie/contratos';
import { carregarMotor, codificarPNG, conferir, corDeHex, desenhar } from '@atelie/nucleo';

const [pasta = 'aplicativos/web/public/artes'] = process.argv.slice(2);
mkdirSync(pasta, { recursive: true });
const motor = await carregarMotor();
for (const estilo of Object.keys(ESTILOS_ARTE)) {
  const vaso = esquemaVaso.parse({
    diametroBaseMm: 82,
    barrigaMm: 7,
    torcaoGraus: 0,
    textura: { tipo: 'lisa' },
    arte: { estilo, semente: 7 },
  });
  const inicio = Date.now();
  const r = conferir(motor, vaso, AREA_UTIL_PADRAO);
  const ruins = r.conferencia.filter((c) => c.resultado !== 'aprovado');
  console.log(estilo, r.resultado, `${Date.now() - inicio} ms`, JSON.stringify(ruins));
  if (!r.pecas) continue;
  const foto = desenhar([{ malha: r.pecas.vaso, cor: corDeHex('#c7a98b') }], {
    largura: 320,
    altura: 320,
    elevacao: 14,
  });
  writeFileSync(`${pasta}/${estilo}.png`, codificarPNG(foto));
}
