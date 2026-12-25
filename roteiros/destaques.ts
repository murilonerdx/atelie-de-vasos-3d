// Imagens para redes sociais com os modelos mais fofos: node roteiros/destaques.ts <pasta> [números das folhas]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  AREA_UTIL_PADRAO,
  CONFIGURACOES,
  esquemaEnfeite,
  MODELOS,
  type Peca,
  type Signo,
  type Vaso,
} from '@atelie/contratos';
import {
  carregarMotor,
  codificarPNG,
  conferir,
  desenhar,
  type Planta,
  plantado,
} from '@atelie/nucleo';
import { chromium } from '@playwright/test';

interface Opcoes {
  /** Texto embaixo da foto. Sem ele, vale o nome do modelo. */
  rotulo?: string;
  mudar?: Partial<Vaso>;
  /** Vários tamanhos lado a lado: 1 é o tamanho normal. */
  trio?: { tamanho: number; cor: string; planta: Planta }[];
}
type Escolha = [modelo: string, cor: string, planta: Planta, opcoes?: Opcoes];
interface Folha {
  titulo: string;
  fundo: string;
  colunas?: number;
  escolhas: Escolha[];
}

/** Símbolo em cima e nome embaixo, os dois na frente. */
const comNome = (
  peca: Peca,
  texto: string,
  extra: Partial<Vaso> = {},
  letra: Vaso['nome']['letra'] = 'cursiva',
): Opcoes => ({
  rotulo: `“${texto}”`,
  mudar: {
    enfeites: [
      esquemaEnfeite.parse({
        peca,
        altura: 77,
        tamanho: ['vela', 'buzio', 'coracao', 'runa_fartura'].includes(peca) ? 21 : 28,
        relevo: peca === 'coracao' ? 3 : 2.6,
      }),
    ],
    nome: { texto, angulo: 0, altura: 37, tamanho: 34, letra },
    ...extra,
  },
});
/** Símbolo no centro, dois menores ao lado e o nome embaixo. */
const amuleto = (
  peca: Peca,
  lado: Peca,
  texto: string,
  letra: Vaso['nome']['letra'] = 'cursiva',
): Opcoes => ({
  rotulo: `“${texto}”`,
  mudar: {
    alturaMm: 108,
    diametroTopoMm: 104,
    diametroBaseMm: 86,
    barrigaMm: 7,
    enfeites: [
      esquemaEnfeite.parse({ peca, altura: 64, tamanho: 36, relevo: 2.4 }),
      esquemaEnfeite.parse({
        peca: lado,
        angulo: 52,
        altura: 63,
        tamanho: 21,
        relevo: 2.4,
        par: true,
      }),
      ...Array.from({ length: 28 }, (_, i) =>
        esquemaEnfeite.parse({
          peca: 'circulo',
          angulo: (((360 / 28) * (i + 0.5) + 180) % 360) - 180,
          altura: 91,
          tamanho: 8.5,
          relevo: 3,
        }),
      ),
    ],
    nome: { texto, angulo: 0, altura: 28, tamanho: 32, letra },
  },
});
const MINI = { alturaMm: 62, diametroTopoMm: 66, diametroBaseMm: 54, barrigaMm: 5 };
const trio = (cores: [string, string, string], plantas: [Planta, Planta, Planta]): Opcoes['trio'] =>
  [0.62, 1, 0.8].map((tamanho, i) => ({
    tamanho,
    cor: cores[i] as string,
    planta: plantas[i] as Planta,
  }));
const signo = (id: Signo, cor: string, planta: Planta): Escolha => [`signo-${id}`, cor, planta];

const FOLHAS: Folha[] = [
  {
    titulo: 'Bichinhos sentados',
    fundo: '#fde7e4',
    escolhas: [
      ['gatinho-sentado', 'Coral', 'margaridas'],
      ['coelhinho-sentado', 'Lavanda', 'tulipas'],
      ['raposinha-sentada', 'Laranja queimado', 'margaridas'],
      ['unicornio-sentado', 'Rosa-chiclete', 'rosinhas'],
      ['pandinha-sentado', 'Branco', 'lavanda'],
      ['elefantinho-sentado', 'Azul-bebê', 'rosinhas'],
    ],
  },
  {
    titulo: 'Carinhas fofas',
    fundo: '#e4f1ea',
    escolhas: [
      ['ursinho', 'Areia', 'margaridas'],
      ['porquinho', 'Rosa-chiclete', 'lavanda'],
      ['sapinho', 'Verde-abacate', 'rosinhas'],
      ['dinossauro', 'Turquesa', 'suculenta'],
      ['corujinha', 'Lavanda', 'cacto'],
      ['raposinha', 'Laranja queimado', 'tulipas'],
    ],
  },
  {
    titulo: 'Para presentear',
    fundo: '#e9e6f8',
    escolhas: [
      ['bonequinho-feliz', 'Coral', 'margaridas'],
      ['meditando', 'Lavanda', 'rosinhas'],
      ['coracoes', 'Rosa-chiclete', 'tulipas'],
      ['papai-noel', 'Coral', 'margaridas'],
      ['cachorrinho-sentado', 'Mostarda', 'tulipas'],
      ['coroa', 'Dourado', 'cacto'],
    ],
  },
  {
    titulo: 'Paz e proteção',
    fundo: '#fbf0d9',
    escolhas: [
      ['buda-meditando', 'Dourado', 'margaridas'],
      ['lotus', 'Rosa-chiclete', 'folhagem'],
      ['nossa-senhora', 'Azul-bebê', 'lavanda'],
      ['hamsa', 'Turquesa', 'rosinhas'],
      ['asas-de-anjo', 'Branco', 'tulipas'],
      ['mandala', 'Coral', 'suculenta'],
    ],
  },
  {
    titulo: 'Um vaso para cada signo',
    fundo: '#e6eaf7',
    colunas: 4,
    escolhas: [
      signo('aries', 'Coral', 'tulipas'),
      signo('touro', 'Verde-abacate', 'suculenta'),
      signo('gemeos', 'Mostarda', 'margaridas'),
      signo('cancer', 'Azul-bebê', 'rosinhas'),
      signo('leao', 'Dourado', 'margaridas'),
      signo('virgem', 'Areia', 'lavanda'),
      signo('libra', 'Rosa-chiclete', 'rosinhas'),
      signo('escorpiao', 'Vinho', 'cacto'),
      signo('sagitario', 'Laranja queimado', 'folhagem'),
      signo('capricornio', 'Terracota', 'espada'),
      signo('aquario', 'Turquesa', 'lavanda'),
      signo('peixes', 'Lavanda', 'tulipas'),
    ],
  },
  {
    titulo: 'Com o nome que você quiser',
    fundo: '#fdeaf0',
    escolhas: [
      ['amor-de-pet', 'Coral', 'margaridas', comNome('patinha', 'Luna')],
      ['infinito', 'Branco', 'rosinhas', comNome('infinito', 'Ana & Leo')],
      ['coracoes', 'Rosa-chiclete', 'tulipas', comNome('coracao', 'Mãe')],
      ['borboletas', 'Lavanda', 'lavanda', comNome('borboleta', 'Sofia')],
      ['lua-e-estrela', 'Azul-bebê', 'suculenta', comNome('lua_estrela', 'Theo')],
      ['lotus', 'Turquesa', 'folhagem', comNome('lotus', 'Vó Rosa')],
    ],
  },
  {
    titulo: 'Paixões e profissões',
    fundo: '#fbeedd',
    escolhas: [
      ['amor-de-pet', 'Mostarda', 'margaridas'],
      ['cafezinho', 'Terracota', 'folhagem'],
      ['musica', 'Lavanda', 'lavanda'],
      ['leitura', 'Verde-abacate', 'rosinhas'],
      ['dentinho', 'Azul-bebê', 'tulipas'],
      ['saude', 'Coral', 'suculenta'],
    ],
  },
  {
    titulo: 'Lembrancinhas de festa',
    fundo: '#e3f2f4',
    escolhas: [
      ['coracoes', 'Azul-bebê', 'suculenta', comNome('coracao', 'Theo', MINI)],
      ['infinito', 'Branco', 'rosinhas', comNome('infinito', 'Bia & Caio', MINI)],
      ['borboletas', 'Rosa-chiclete', 'margaridas', comNome('borboleta', '15 anos', MINI)],
      [
        'estrela',
        'Mostarda',
        'cacto',
        comNome('estrela', '1 aninho', { ...MINI, formato: 'redondo', torcaoGraus: 0 }),
      ],
      ['pomba-da-paz', 'Lavanda', 'lavanda', comNome('pomba', 'Batizado', MINI)],
      ['amor-de-pet', 'Turquesa', 'suculenta', comNome('patinha', 'Obrigado', MINI)],
    ],
  },
  {
    titulo: 'Trios para decorar',
    fundo: '#eef0e2',
    colunas: 1,
    escolhas: [
      [
        'onda',
        'Coral',
        'suculenta',
        {
          rotulo: 'Trio Ondas',
          trio: trio(['Areia', 'Terracota', 'Coral'], ['suculenta', 'folhagem', 'cacto']),
        },
      ],
      [
        'ursinho',
        'Areia',
        'suculenta',
        {
          rotulo: 'Família Ursinho',
          trio: trio(
            ['Rosa-chiclete', 'Areia', 'Azul-bebê'],
            ['suculenta', 'margaridas', 'rosinhas'],
          ),
        },
      ],
      [
        'flor',
        'Lavanda',
        'suculenta',
        {
          rotulo: 'Trio Flor',
          trio: trio(['Mostarda', 'Lavanda', 'Rosa-chiclete'], ['cacto', 'lavanda', 'tulipas']),
        },
      ],
    ],
  },
  {
    titulo: 'A força dos orixás',
    fundo: '#fbf1dc',
    colunas: 4,
    escolhas: [
      ['oxala', 'Branco', 'margaridas'],
      ['iemanja', 'Azul-bebê', 'rosinhas'],
      ['oxum', 'Dourado', 'margaridas'],
      ['ogum', 'Índigo', 'espada'],
      ['iansa', 'Coral', 'tulipas'],
      ['xango', 'Terracota', 'suculenta'],
      ['oxossi', 'Turquesa', 'folhagem'],
      ['ossain', 'Verde-abacate', 'folhagem'],
    ],
  },
  {
    titulo: 'Kit dos sete chakras',
    fundo: '#efe9f8',
    colunas: 4,
    escolhas: [
      ['chakra-raiz', 'Coral', 'suculenta'],
      ['chakra-sacral', 'Laranja queimado', 'folhagem'],
      ['chakra-plexo', 'Mostarda', 'margaridas'],
      ['chakra-coracao', 'Verde-abacate', 'rosinhas'],
      ['chakra-garganta', 'Azul-bebê', 'tulipas'],
      ['chakra-testa', 'Índigo', 'lavanda'],
      ['chakra-coroa', 'Lavanda', 'lavanda'],
      ['meditando', 'Branco', 'suculenta'],
    ],
  },
  {
    titulo: 'Amuleto com o seu nome',
    fundo: '#e3f0f2',
    escolhas: [
      ['hamsa', 'Turquesa', 'suculenta', amuleto('hamsa', 'olho_grego', 'Clara')],
      ['hamsa', 'Coral', 'tulipas', amuleto('runa_protecao', 'leao', 'Rafael')],
      ['hamsa', 'Lavanda', 'lavanda', amuleto('lua_estrela', 'cristal', 'Luiza')],
      ['hamsa', 'Areia', 'folhagem', amuleto('arvore_da_vida', 'pomba', 'Casa da Vó')],
      ['hamsa', 'Azul-bebê', 'rosinhas', amuleto('ondas', 'peixes', 'Marina')],
      ['hamsa', 'Rosa-chiclete', 'margaridas', amuleto('asas', 'estrela', 'Helena')],
    ],
  },
  {
    titulo: 'Palavras que abençoam',
    fundo: '#fdeee6',
    escolhas: [
      ['hamsa', 'Branco', 'rosinhas', comNome('pomba', 'Paz')],
      ['hamsa', 'Mostarda', 'margaridas', comNome('sol', 'Gratidão')],
      ['hamsa', 'Terracota', 'folhagem', comNome('buzio', 'Axé')],
      ['hamsa', 'Lavanda', 'lavanda', comNome('lotus', 'Namastê')],
      ['hamsa', 'Azul-bebê', 'tulipas', comNome('vela', 'Fé')],
      ['hamsa', 'Verde-abacate', 'suculenta', comNome('runa_fartura', 'Fartura')],
    ],
  },
  {
    titulo: 'Runas, cristais e mistério',
    fundo: '#e7e6f4',
    colunas: 4,
    escolhas: [
      ['runa-protecao', 'Terracota', 'cacto'],
      ['runa-fartura', 'Verde-abacate', 'suculenta'],
      ['runa-alegria', 'Mostarda', 'margaridas'],
      ['runa-uniao', 'Coral', 'rosinhas'],
      ['cristais', 'Lavanda', 'lavanda'],
      ['olho-de-horus', 'Dourado', 'espada'],
      ['serpente', 'Turquesa', 'folhagem'],
      ['espiral-tripla', 'Azul-bebê', 'tulipas'],
    ],
  },
  {
    titulo: 'Vasos fora do padrão',
    fundo: '#efe9dd',
    colunas: 4,
    escolhas: [
      ['chama', 'Laranja queimado', 'suculenta'],
      ['vestido', 'Rosa-chiclete', 'rosinhas'],
      ['pedra-bruta', 'Índigo', 'cacto'],
      ['dancarino', 'Turquesa', 'folhagem'],
      ['petala-aberta', 'Lavanda', 'margaridas'],
      ['dragao', 'Verde-abacate', 'espada'],
      ['caracol', 'Areia', 'suculenta'],
      ['torre-de-pisa', 'Mostarda', 'suculenta'],
    ],
  },
  {
    titulo: 'Nenhum igual ao outro',
    fundo: '#e2ecea',
    colunas: 4,
    escolhas: [
      ['moranga', 'Laranja queimado', 'folhagem'],
      ['coroa-de-fogo', 'Vinho', 'espada'],
      ['sorvete', 'Azul-bebê', 'suculenta'],
      ['meteorito', 'Grafite', 'suculenta'],
      ['onda-gigante', 'Turquesa', 'lavanda'],
      ['turbante', 'Mostarda', 'cacto'],
      ['coral-vivo', 'Coral', 'tulipas'],
      ['barro-amassado', 'Terracota', 'rosinhas'],
    ],
  },
  {
    titulo: 'Casa de vó',
    fundo: '#f7ecdc',
    colunas: 4,
    escolhas: [
      ['bule-da-vovo', 'Azul-bebê', 'rosinhas'],
      ['xicara-de-cha', 'Branco', 'margaridas'],
      ['manta-de-croche', 'Rosa-chiclete', 'tulipas'],
      ['azulejo-portugues', 'Índigo', 'folhagem'],
      ['cesto-de-feira', 'Areia', 'margaridas'],
      ['jarro-antigo', 'Terracota', 'folhagem'],
      ['pote-de-barro', 'Mostarda', 'espada'],
      ['lapidado', 'Verde-água', 'lavanda'],
    ],
  },
  {
    titulo: 'Camadas e recortes',
    fundo: '#ebe7f3',
    colunas: 4,
    escolhas: [
      ['babados', 'Rosa-chiclete', 'rosinhas'],
      ['cortadinho', 'Verde-abacate', 'suculenta'],
      ['lapidado', 'Azul-bebê', 'tulipas'],
      ['ziguezague', 'Mostarda', 'espada'],
      ['origami', 'Coral', 'cacto'],
      ['leques', 'Turquesa', 'margaridas'],
      ['alcachofra', 'Lavanda', 'folhagem'],
      ['cortadinho-girando', 'Terracota', 'lavanda'],
    ],
  },
];

const [pasta = 'destaques', ...so] = process.argv.slice(2);
mkdirSync(pasta, { recursive: true });
const motor = await carregarMotor();
const fonte = readFileSync(
  'node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
).toString('base64');
const navegador = await chromium.launch({ channel: process.env.NAVEGADOR ?? 'msedge' });
const pagina = await navegador.newPage({
  viewport: { width: 1080, height: 1350 },
  deviceScaleFactor: 2,
});
const corDe = (nome: string) => {
  const cor = CONFIGURACOES.cores.inicial.find((c) => c.nome === nome);
  if (!cor) throw new Error(`Cor não existe: ${nome}`);
  return cor.hex;
};
/** Cena de um vaso já conferido: reprovado ou com ressalva não vira propaganda. */
const cenaDe = (id: string, vaso: Vaso, cor: string, planta: Planta, semente: number) => {
  const { pecas, resultado, conferencia } = conferir(motor, vaso, AREA_UTIL_PADRAO);
  if (!pecas || resultado !== 'aprovado')
    throw new Error(`${id}: ${resultado} ${conferencia.map((c) => c.mensagem).join(' ')}`);
  return plantado(vaso, { ...pecas, pratinho: null }, corDe(cor), planta, semente);
};
const diminuir = (v: Vaso, k: number): Vaso => ({
  ...v,
  alturaMm: v.alturaMm * k,
  diametroTopoMm: v.diametroTopoMm * k,
  diametroBaseMm: v.diametroBaseMm * k,
  barrigaMm: v.barrigaMm * k,
  textura: { ...v.textura, profundidadeMm: v.textura.profundidadeMm * k },
});
for (const [n, { titulo, fundo, colunas = 3, escolhas }] of FOLHAS.entries()) {
  if (so.length > 0 && !so.includes(String(n + 1))) continue;
  const fotos = escolhas.map(([id, cor, planta, { rotulo, mudar, trio } = {}], i) => {
    const m = MODELOS.find((x) => x.id === id);
    if (!m) throw new Error(`Modelo não existe: ${id}`);
    const vaso = { ...m.vaso, ...mudar };
    const cena = trio
      ? trio.flatMap((t, k) =>
          cenaDe(id, diminuir(vaso, t.tamanho), t.cor, t.planta, k + 3).map((p) => ({
            ...p,
            x: ([-0.98, 0, 1.08][k] as number) * vaso.diametroTopoMm,
          })),
        )
      : cenaDe(id, vaso, cor, planta, i + 3);
    const tamanho = trio ? { largura: 1700, altura: 640 } : { largura: 720, altura: 1080 };
    const png = codificarPNG(desenhar(cena, { ...tamanho, elevacao: 14 }));
    writeFileSync(`${pasta}/${n + 1}-${i + 1}-${id}.png`, png);
    const dados = Buffer.from(png).toString('base64');
    return `<figure><img src="data:image/png;base64,${dados}"><figcaption>${rotulo ?? m.nome}</figcaption></figure>`;
  });
  await pagina.setContent(`<!doctype html><meta charset="utf8"><style>
@font-face{font-family:F;font-weight:300 900;src:url(data:font/woff2;base64,${fonte})}
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;padding:56px 44px 40px;background:${fundo};color:#17302a;font-family:F;display:flex;flex-direction:column}
h1{font-size:72px;line-height:1;letter-spacing:-.03em;font-weight:700;padding-left:12px;white-space:nowrap}
main{flex:1;display:grid;grid-template-columns:repeat(${colunas},1fr);grid-auto-rows:minmax(0,1fr);gap:18px;margin-top:34px;min-height:0}
figure{text-align:center;display:flex;flex-direction:column;min-height:0}
img{flex:1;min-height:0;width:100%;object-fit:contain;object-position:bottom}
figcaption{font-size:27px;font-weight:600;line-height:1.15;padding-top:10px}
footer{font-size:22px;padding:22px 12px 0;opacity:.75}
</style><h1>${titulo}</h1><main>${fotos.join('')}</main><footer>Imagem feita no computador. Planta só de exemplo.</footer>`);
  await pagina.screenshot({ path: `${pasta}/folha-${n + 1}.png` });
  console.log(titulo);
}
await navegador.close();
