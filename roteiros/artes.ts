// Gera as fotos dos estilos de arte: node roteiros/artes.ts [pasta]
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  AREA_UTIL_PADRAO,
  CONFIGURACOES,
  ESTILOS_ARTE,
  esquemaVaso,
  PLANTAS,
} from '@atelie/contratos';
import {
  carregarMotor,
  codificarPNG,
  conferir,
  desenhar,
  type Planta,
  plantado,
} from '@atelie/nucleo';

const [pasta = 'aplicativos/web/public/artes'] = process.argv.slice(2);
mkdirSync(pasta, { recursive: true });
const motor = await carregarMotor();
const plantas = Object.keys(PLANTAS) as Planta[];
const CORES = [
  'Terracota',
  'Turquesa',
  'Mostarda',
  'Lavanda',
  'Coral',
  'Verde-floresta',
  'Rosa-chiclete',
  'Índigo',
];
for (const [n, estilo] of Object.keys(ESTILOS_ARTE).entries()) {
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
  const cor = CONFIGURACOES.cores.inicial.find((c) => c.nome === CORES[n % CORES.length]);
  const planta = plantas[(n * 3) % plantas.length] as Planta;
  const pecas = { ...r.pecas, pratinho: null };
  const foto = desenhar(plantado(vaso, pecas, cor?.hex ?? '#c7a98b', planta, n), {
    largura: 320,
    altura: 320,
    elevacao: 14,
  });
  writeFileSync(`${pasta}/${estilo}.png`, codificarPNG(foto));
}
