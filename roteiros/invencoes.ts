// Confere o inventor: node roteiros/invencoes.ts <pasta> [quantas por estética]
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  AREA_UTIL_PADRAO,
  CONFIGURACOES,
  ESTETICAS,
  inventar,
  type NomeEstetica,
  PLANTAS,
  ramificar,
} from '@atelie/contratos';
import {
  carregarMotor,
  codificarPNG,
  conferir,
  desenhar,
  type Planta,
  plantado,
} from '@atelie/nucleo';

const [pasta = 'invencoes', quantas = '3'] = process.argv.slice(2);
mkdirSync(pasta, { recursive: true });
const motor = await carregarMotor();
const plantas = Object.keys(PLANTAS) as Planta[];
const cores = CONFIGURACOES.cores.inicial;
let [feitas, aprovadas] = [0, 0];
for (const e of Object.keys(ESTETICAS) as NomeEstetica[])
  for (let i = 0; i < Number(quantas); i++) {
    const mae = inventar(e, 100 + i * 37);
    // A última de cada linha é uma ramificação da anterior.
    const x = i % 5 === 4 ? ramificar(inventar(e, 100 + (i - 1) * 37).vaso, 7 + feitas) : mae;
    const r = conferir(motor, x.vaso, AREA_UTIL_PADRAO);
    feitas++;
    if (r.resultado === 'aprovado') aprovadas++;
    else {
      const ruins = r.conferencia.filter((c) => c.resultado !== 'aprovado');
      console.log(e, i, x.nome, r.resultado, ruins.map((c) => c.verificacao).join(' '));
    }
    if (!r.pecas) continue;
    const hex = cores.find((c) => c.nome === mae.cores[i % mae.cores.length])?.hex ?? '#c7a98b';
    // A foto é vitrine: só sai de vaso aprovado.
    if (r.resultado !== 'aprovado') continue;
    const pecas = { ...r.pecas, pratinho: null };
    const planta = plantas[feitas % plantas.length] as Planta;
    const foto = desenhar(plantado(x.vaso, pecas, hex, planta, feitas), {
      largura: 320,
      altura: 320,
      elevacao: 14,
    });
    writeFileSync(`${pasta}/${e}-${i}-${x.nome}.png`, codificarPNG(foto));
  }
console.log(`${aprovadas} de ${feitas} aprovadas`);
