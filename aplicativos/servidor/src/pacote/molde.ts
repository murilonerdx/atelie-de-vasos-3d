// Molde da caixa em tamanho real, repartido em folhas A4 para colar no papelão.
import { type PedidoDeCaixa, TIPOS_DE_CAIXA } from '@atelie/contratos';
import { calcularCaixa, type Trecho } from '@atelie/nucleo';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

const PT = 72 / 25.4;
const FOLHA = { largura: 210, altura: 297 };
const MARGEM = 12;
const PRETO = rgb(0, 0, 0);
const AZUL = rgb(0.04, 0.31, 0.84);
const CINZA = rgb(0.6, 0.6, 0.6);
const cm = (mm: number) => (mm / 10).toFixed(1).replace('.', ',');

const PASSOS = {
  abas: [
    'Imprima em tamanho real (100%), sem ajustar à página.',
    'Confira a régua desta folha: ela precisa medir exatamente 10 cm.',
    'Recorte as folhas na linha cinza e emende: A1, A2, A3 lado a lado; B1 abaixo de A1.',
    'Prenda o molde no papelão. Corte nas linhas pretas.',
    'Nas linhas azuis, passe a ponta de uma caneta sem tinta com a régua, sem cortar.',
    'Dobre as quatro paredes e cole a aba estreita por dentro.',
    'Feche o fundo: primeiro as abas de dentro, depois as de fora. Passe fita.',
  ],
  tampa: [
    'Imprima em tamanho real (100%), sem ajustar à página.',
    'Confira a régua desta folha: ela precisa medir exatamente 10 cm.',
    'Recorte as folhas na linha cinza e emende: A1, A2, A3 lado a lado; B1 abaixo de A1.',
    'Prenda o molde no papelão. Corte nas linhas pretas.',
    'Nas linhas azuis, passe a ponta de uma caneta sem tinta com a régua, sem cortar.',
    'Levante as paredes da base e cole as abas dos cantos por dentro.',
    'Faça o mesmo com a tampa. Ela desce por cima da base.',
  ],
};

/** Parte de um trecho que cai dentro da janela, ou nada. */
function recortar([a, b]: Trecho, x0: number, y0: number, l: number, h: number): Trecho | null {
  let [de, ate] = [0, 1];
  const d = [b[0] - a[0], b[1] - a[1]] as const;
  for (const [p, q] of [
    [-d[0], a[0] - x0],
    [d[0], x0 + l - a[0]],
    [-d[1], a[1] - y0],
    [d[1], y0 + h - a[1]],
  ] as const) {
    if (p === 0) {
      if (q < 0) return null;
    } else if (p < 0) de = Math.max(de, q / p);
    else ate = Math.min(ate, q / p);
  }
  if (ate - de <= 1e-9) return null;
  const em = (t: number): [number, number] => [a[0] + d[0] * t, a[1] + d[1] * t];
  return [em(de), em(ate)];
}

export async function moldeEmPdf(pedido: PedidoDeCaixa): Promise<Uint8Array> {
  const molde = calcularCaixa(pedido);
  const pdf = await PDFDocument.create();
  pdf.setTitle('Molde da caixa');
  const [normal, forte] = [
    await pdf.embedFont(StandardFonts.Helvetica),
    await pdf.embedFont(StandardFonts.HelveticaBold),
  ];
  // Em pé ou deitada: vale a posição que gasta menos folhas.
  const contar = (l: number, h: number) =>
    Math.ceil(molde.larguraMm / (l - 2 * MARGEM)) * Math.ceil(molde.alturaMm / (h - 2 * MARGEM));
  const deitada = contar(FOLHA.altura, FOLHA.largura) < contar(FOLHA.largura, FOLHA.altura);
  const [L, H] = deitada ? [FOLHA.altura, FOLHA.largura] : [FOLHA.largura, FOLHA.altura];
  const [util, alto] = [L - 2 * MARGEM, H - 2 * MARGEM];
  const colunas = Math.ceil(molde.larguraMm / util);
  const linhas = Math.ceil(molde.alturaMm / alto);

  const capa = pdf.addPage([FOLHA.largura * PT, FOLHA.altura * PT]);
  const escrever = (t: string, x: number, y: number, tam = 11, f = normal) =>
    capa.drawText(t, { x: x * PT, y: y * PT, size: tam, font: f });
  escrever('Molde da caixa', 15, 270, 24, forte);
  escrever(TIPOS_DE_CAIXA[pedido.tipo], 15, 260, 13);
  const { dentro, fora } = molde;
  [
    `Espaço de dentro: ${cm(dentro.larguraMm)} x ${cm(dentro.profundidadeMm)} x ${cm(dentro.alturaMm)} cm (largura, profundidade, altura)`,
    `Caixa fechada: ${cm(fora.larguraMm)} x ${cm(fora.profundidadeMm)} x ${cm(fora.alturaMm)} cm`,
    `Papelão aberto: ${cm(molde.larguraMm)} x ${cm(molde.alturaMm)} cm, com ${String(pedido.papelaoMm).replace('.', ',')} mm de espessura`,
    `Folhas do molde: ${colunas * linhas}`,
  ].forEach((t, i) => {
    escrever(t, 15, 247 - i * 7);
  });
  PASSOS[pedido.tipo].forEach((t, i) => {
    escrever(`${i + 1}.`, 15, 210 - i * 9, 11, forte);
    escrever(t, 22, 210 - i * 9);
  });
  const riscar = (
    pagina: typeof capa,
    [a, b]: Trecho,
    cor: typeof PRETO,
    grossura: number,
    tracejado?: number[],
  ) =>
    pagina.drawLine({
      start: { x: a[0] * PT, y: a[1] * PT },
      end: { x: b[0] * PT, y: b[1] * PT },
      thickness: grossura,
      color: cor,
      ...(tracejado && { dashArray: tracejado }),
    });
  for (let i = 0; i <= 10; i++)
    riscar(
      capa,
      [
        [15 + i * 10, 130],
        [15 + i * 10, i % 5 ? 133 : 136],
      ],
      PRETO,
      0.8,
    );
  riscar(
    capa,
    [
      [15, 130],
      [115, 130],
    ],
    PRETO,
    0.8,
  );
  escrever('10 cm', 118, 130, 11, forte);
  // Miniatura, com as folhas marcadas.
  const k = Math.min(180 / molde.larguraMm, 95 / molde.alturaMm);
  const mini = ([a, b]: Trecho): Trecho => [
    [15 + a[0] * k, 18 + a[1] * k],
    [15 + b[0] * k, 18 + b[1] * k],
  ];
  for (const t of molde.cortes) riscar(capa, mini(t), PRETO, 0.8);
  for (const t of molde.dobras) riscar(capa, mini(t), AZUL, 0.8, [3, 2]);

  for (let j = 0; j < linhas; j++)
    for (let i = 0; i < colunas; i++) {
      const pagina = pdf.addPage([L * PT, H * PT]);
      const x0 = i * util;
      const y0 = molde.alturaMm - (j + 1) * alto; // a primeira fileira é a de cima
      const nome = `${String.fromCharCode(65 + j)}${i + 1}`;
      pagina.drawRectangle({
        x: MARGEM * PT,
        y: MARGEM * PT,
        width: util * PT,
        height: alto * PT,
        borderColor: CINZA,
        borderWidth: 0.4,
      });
      pagina.drawText(`${nome}   preto: cortar   azul: dobrar`, {
        x: MARGEM * PT,
        y: (H - MARGEM + 3) * PT,
        size: 9,
        font: forte,
        color: CINZA,
      });
      for (const [lista, cor, traco] of [
        [molde.cortes, PRETO, undefined],
        [molde.dobras, AZUL, [8, 4]],
      ] as const)
        for (const trecho of lista) {
          const t = recortar(trecho, x0, y0, util, alto);
          if (!t) continue;
          const mover = ([x, y]: [number, number]): [number, number] => [
            x - x0 + MARGEM,
            y - y0 + MARGEM,
          ];
          riscar(pagina, [mover(t[0]), mover(t[1])], cor, 0.9, traco ? [...traco] : undefined);
        }
    }
  return pdf.save();
}
