// Monta a imagem de apresentação com as fotos já geradas:
// node roteiros/apresentacao.ts <saida.png> [pasta das invenções]
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CATEGORIAS, ESTETICAS, ESTILOS_ARTE, MODELOS_DA_GALERIA } from '@atelie/contratos';
import { chromium } from '@playwright/test';

const [saida = 'apresentacao.png', invencoes] = process.argv.slice(2);
const publico = resolve('aplicativos/web/public');
const embutir = (arquivo: string) =>
  `data:image/png;base64,${readFileSync(arquivo).toString('base64')}`;
const cartao = (arquivo: string, nome: string) =>
  `<figure><img src="${embutir(arquivo)}"><figcaption>${nome}</figcaption></figure>`;
const secao = (titulo: string, cartoes: string[]) =>
  `<section><h2>${titulo} <small>${cartoes.length}</small></h2><div>${cartoes.join('')}</div></section>`;

const modelos = Object.entries(CATEGORIAS).map(([id, nome]) =>
  secao(
    nome,
    MODELOS_DA_GALERIA.filter((m) => m.categoria === id).map((m) =>
      cartao(`${publico}/modelos/${m.id}.png`, m.nome),
    ),
  ),
);
const artes = Object.entries(ESTILOS_ARTE).map(([id, nome]) =>
  cartao(`${publico}/artes/${id}.png`, nome),
);
const ideias = (invencoes ? readdirSync(invencoes) : []).map((f) => {
  const [estetica = '', , ...nome] = f.replace('.png', '').split('-');
  const grupo = ESTETICAS[estetica as keyof typeof ESTETICAS]?.nome ?? '';
  return cartao(`${invencoes}/${f}`, `${nome.join('-')}<br><em>${grupo}</em>`);
});
const fonte = readFileSync(
  'node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
).toString('base64');
const html = `<!doctype html><meta charset="utf8"><style>
@font-face{font-family:F;font-weight:300 900;src:url(data:font/woff2;base64,${fonte})}
*{margin:0;box-sizing:border-box}
body{width:2400px;padding:110px 90px;background:#edf1ee;color:#17302a;font-family:F}
h1{font-size:150px;line-height:1;letter-spacing:-.035em;font-weight:700}
header p{font-size:40px;margin:28px 0 20px;max-width:1500px;line-height:1.35}
section{padding-top:70px}
h2{font-size:58px;letter-spacing:-.02em;margin-bottom:24px}
small{font-weight:400;opacity:.6}
section div{display:grid;grid-template-columns:repeat(8,1fr);gap:18px}
figure{background:#fff;border-radius:20px;padding:12px 10px 18px;text-align:center}
img{width:100%;display:block}
figcaption{font-size:25px;font-weight:600;line-height:1.2;margin-top:6px}
em{font-style:normal;font-weight:400;opacity:.7;font-size:22px}
</style><header><h1>Ateliê de Vasos</h1><p>${MODELOS_DA_GALERIA.length} modelos, ${artes.length} desenhos em relevo${
  ideias.length ? ` e ${ideias.length} vasos inventados` : ''
}. Imagens geradas no computador. As plantas são só ilustração.</p></header>
${modelos.join('')}${secao('Desenhos em relevo', artes)}${ideias.length ? secao('Inventados pelo ateliê', ideias) : ''}`;

const navegador = await chromium.launch({ channel: process.env.NAVEGADOR ?? 'msedge' });
const pagina = await navegador.newPage({ viewport: { width: 2400, height: 1200 } });
await pagina.setContent(html, { waitUntil: 'load' });
await pagina.screenshot({ path: saida, fullPage: true });
await navegador.close();
console.log(saida, MODELOS_DA_GALERIA.length, artes.length, ideias.length);
