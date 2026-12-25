// Gera os desenhos dos símbolos para o editor: node roteiros/simbolos.ts [pasta]
import { mkdirSync, writeFileSync } from 'node:fs';
import { SIMBOLOS, type Simbolo } from '@atelie/contratos';
import { carregarMotor, comLimpeza, desenharSimbolo } from '@atelie/nucleo';

const [pasta = 'aplicativos/web/public/simbolos'] = process.argv.slice(2);
mkdirSync(pasta, { recursive: true });
const motor = await carregarMotor();
for (const id of Object.keys(SIMBOLOS) as Simbolo[])
  comLimpeza((g) => {
    const cs = desenharSimbolo(motor, id, g);
    const { min, max } = cs.bounds();
    const lado = Math.max(max[0] - min[0], max[1] - min[1]) * 1.08;
    const [cx, cy] = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2];
    const k = 100 / lado;
    const d = cs
      .toPolygons()
      .map(
        (p) =>
          `M${p.map(([x, y]) => `${((x - cx) * k + 50).toFixed(1)} ${(50 - (y - cy) * k).toFixed(1)}`).join('L')}Z`,
      )
      .join('');
    writeFileSync(
      `${pasta}/${id}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#3b2f2a" fill-rule="evenodd" d="${d}"/></svg>\n`,
    );
  });
