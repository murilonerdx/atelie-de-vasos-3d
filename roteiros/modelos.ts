// Gera as fotos da galeria de modelos, já com planta: node roteiros/modelos.ts [pasta] [ids...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { AREA_UTIL_PADRAO, CONFIGURACOES, MODELOS, PLANTAS } from '@atelie/contratos';
import {
  carregarMotor,
  codificarPNG,
  conferir,
  desenhar,
  type Planta,
  plantado,
} from '@atelie/nucleo';

const [pasta = 'aplicativos/web/public/modelos', ...ids] = process.argv.slice(2);
const CORES = CONFIGURACOES.cores.inicial.filter(
  (c) => !['Preto', 'Verde-neon', 'Mármore negro', 'Roxo profundo'].includes(c.nome),
);
const FIXAS: Record<string, string> = {
  'papai-noel': 'Coral',
  'noel-sentado': 'Coral',
  abobora: 'Laranja queimado',
  cacto: 'Verde-floresta',
  sapinho: 'Verde-abacate',
  porquinho: 'Rosa-chiclete',
  dinossauro: 'Turquesa',
  cruz: 'Branco',
  'nossa-senhora': 'Azul-bebê',
  buda: 'Dourado',
  'buda-meditando': 'Dourado',
  ganesha: 'Mostarda',
  amor: 'Rosa-chiclete',
  'sagrado-coracao': 'Vinho',
  'olho-grego': 'Índigo',
};
mkdirSync(pasta, { recursive: true });
const motor = await carregarMotor();
const plantas = Object.keys(PLANTAS) as Planta[];
// Figura de boca estreita pede flor de haste fina.
const FINAS: Planta[] = ['margaridas', 'tulipas', 'lavanda', 'rosinhas'];
for (const [n, m] of MODELOS.entries()) {
  if (ids.length > 0 && !ids.includes(m.id)) continue;
  const inicio = Date.now();
  const r = conferir(motor, m.vaso, AREA_UTIL_PADRAO);
  const ruins = r.conferencia.filter((c) => c.resultado !== 'aprovado');
  console.log(m.id, r.resultado, `${Date.now() - inicio} ms`, JSON.stringify(ruins));
  if (!r.pecas) continue;
  const cor = CORES.find((c) => c.nome === FIXAS[m.id]) ?? CORES[(n * 7) % CORES.length];
  const lista = m.categoria === 'inteiros' ? FINAS : plantas;
  const planta = lista[n % lista.length] as Planta;
  const pecas = { ...r.pecas, pratinho: null };
  const cena = plantado(m.vaso, pecas, cor?.hex ?? '#b9623f', planta, n);
  const foto = desenhar(cena, { largura: 320, altura: 320, elevacao: 14 });
  writeFileSync(`${pasta}/${m.id}.png`, codificarPNG(foto));
}
