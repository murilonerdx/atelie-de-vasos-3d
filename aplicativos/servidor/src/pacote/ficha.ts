import type { Material } from '@atelie/contratos';
import type { Medidas } from '@atelie/nucleo';
import { alturaDoCorpo, orbitaDosFuros, raioInterno, raioNominal } from '@atelie/nucleo';
import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from 'pdf-lib';
import { type DadosPacote, type ItemPacote, mm, telefoneLegivel } from './mensagem.ts';

const A4 = [595.28, 841.89] as const;
const M = 40;
const TEXTO = rgb(0.09, 0.19, 0.16);
const SUAVE = rgb(0.31, 0.39, 0.36);
const LINHA = rgb(0.75, 0.8, 0.77);
const FUNDO = rgb(0.93, 0.945, 0.933);

/** As letras do PDF cobrem o português. Outros símbolos viram "?" em vez de derrubar a ficha. */
const limpar = (s: string) =>
  s
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018-\u201d\u2022\u2026]/g, '?');

interface Fontes {
  normal: PDFFont;
  forte: PDFFont;
}
interface Ctx {
  p: PDFPage;
  f: Fontes;
}
const escrever = (
  { p, f }: Ctx,
  texto: string,
  x: number,
  y: number,
  { tam = 10, forte = false, cor = TEXTO, larguraMax = 0 } = {},
) => {
  const fonte = forte ? f.forte : f.normal;
  let t = limpar(texto);
  if (larguraMax && fonte.widthOfTextAtSize(t, tam) > larguraMax) {
    while (t && fonte.widthOfTextAtSize(`${t}…`, tam) > larguraMax) t = t.slice(0, -1);
    t = `${t}…`;
  }
  p.drawText(t, { x, y, size: tam, font: fonte, color: cor });
  return fonte.widthOfTextAtSize(t, tam);
};
const linha = (p: PDFPage, x1: number, y1: number, x2: number, y2: number, cor = SUAVE, e = 0.7) =>
  p.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: e, color: cor });

function cotaH(c: Ctx, x1: number, x2: number, y: number, texto: string) {
  linha(c.p, x1, y, x2, y);
  for (const x of [x1, x2]) linha(c.p, x, y - 3, x, y + 3);
  const w = c.f.normal.widthOfTextAtSize(texto, 8.5);
  escrever(c, texto, (x1 + x2) / 2 - w / 2, y + 4, { tam: 8.5 });
}

/** Contorno do vaso em pontos do PDF, a partir da base e do centro dados. */
function contornos({ vaso }: ItemPacote, esc: number, cx: number, y0: number) {
  const N = 48;
  const t0 = vaso.fundoMm / vaso.alturaMm;
  const fora = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    return [raioNominal(vaso, t) * esc, y0 + t * vaso.alturaMm * esc] as const;
  });
  const dentro = Array.from({ length: N + 1 }, (_, i) => {
    const t = t0 + (1 - t0) * (i / N);
    return [raioInterno(vaso, t) * esc, y0 + t * vaso.alturaMm * esc] as const;
  });
  return { fora, dentro, cx };
}

/** Corte pelo meio: parede, fundo e furo, com as medidas. */
function desenharCorte(c: Ctx, item: ItemPacote, esc: number, cx: number, y0: number) {
  const { vaso } = item;
  const { fora, dentro } = contornos(item, esc, cx, y0);
  // Coordenadas de SVG: y para baixo a partir da origem dada em drawSvgPath.
  const xy = (x: number, y: number) => `${x.toFixed(2)} ${(-(y - y0)).toFixed(2)}`;
  for (const lado of [-1, 1]) {
    const pts = [
      ...fora.map(([x, y]) => xy(lado * x, y)),
      ...dentro.toReversed().map(([x, y]) => xy(lado * x, y)),
      xy(0, y0 + vaso.fundoMm * esc),
      xy(0, y0),
    ];
    c.p.drawSvgPath(`M ${pts.join(' L ')} Z`, { x: cx, y: y0, color: rgb(0.55, 0.66, 0.6) });
  }
  const { quantidade, diametroMm } = vaso.furos;
  if (quantidade > 0) {
    const r = (diametroMm / 2) * esc;
    // Com vários furos, o corte passa pelo primeiro.
    const x = cx + orbitaDosFuros(vaso) * esc;
    c.p.drawRectangle({
      x: x - r,
      y: y0 - 0.5,
      width: r * 2,
      height: vaso.fundoMm * esc + 1,
      color: rgb(1, 1, 1),
    });
    escrever(c, `${quantidade} furo(s) de ${mm(diametroMm)} mm`, cx - 38, y0 - 14, { tam: 8.5 });
  } else escrever(c, 'Sem furo (cachepô)', cx - 34, y0 - 14, { tam: 8.5 });
  const meio = dentro[24] as readonly [number, number];
  linha(c.p, cx + meio[0] + (vaso.paredeMm * esc) / 2, meio[1], cx + 8, meio[1] + 16);
  escrever(c, `parede mínima ${mm(vaso.paredeMm)} mm`, cx - 62, meio[1] + 18, { tam: 8.5 });
  linha(c.p, cx - 18, y0 + (vaso.fundoMm * esc) / 2, cx - 26, y0 + vaso.fundoMm * esc + 13);
  escrever(c, `fundo ${mm(vaso.fundoMm)} mm`, cx - 48, y0 + vaso.fundoMm * esc + 16, { tam: 8.5 });
}

function tabela(c: Ctx, y: number, larguras: number[], linhas: string[][], tam = 8.5) {
  const total = larguras.reduce((a, b) => a + b, 0);
  let yy = y;
  linhas.forEach((celulas, n) => {
    if (n === 0) c.p.drawRectangle({ x: M, y: yy - 5, width: total, height: 17, color: FUNDO });
    let x = M + 5;
    celulas.forEach((t, k) => {
      const l = larguras[k] as number;
      escrever(c, t, x, yy, { tam, forte: n === 0, larguraMax: l - 8 });
      x += l;
    });
    linha(c.p, M, yy - 5, M + total, yy - 5, LINHA, 0.5);
    yy -= 17;
  });
  return yy;
}

const TEMPERATURA: Record<Material, string> = {
  PLA: 'PLA: peça para uso interno e seco.',
  PETG: 'PETG: peça para contato frequente com água.',
  ASA: 'ASA: peça para sol e chuva. Usar impressora fechada.',
};

export interface PecaFicha {
  item: ItemPacote;
  medidas: Medidas;
  /** Só o vaso, visto de frente, sem perspectiva. */
  frente: { png: Uint8Array; pxPorMm: number; largura: number; altura: number };
  arquivos: { vaso: string; pratinho: string | null };
}

/** Sugestões para o bico cadastrado. A conferência do vaso supõe 0,4 mm. */
function ajustesDoBico(bico: number, parede: number) {
  const linhas = Math.max(2, Math.floor(parede / bico));
  const n = (x: number) => x.toFixed(2).replace('.', ',');
  return [
    `${mm(bico)} mm`,
    `${n(bico * 0.375)} a ${n(bico * 0.5)} mm`,
    bico === 0.4 ? '4 ou 5 linhas' : `${linhas} linhas ou mais`,
    '5 camadas',
    'De pé, com o fundo na mesa',
  ];
}

export async function gerarFicha(dados: DadosPacote, pecas: PecaFicha[]) {
  const doc = await PDFDocument.create();
  doc.setTitle(`Ficha técnica ${dados.codigo} v${dados.versao}`);
  doc.setLanguage('pt-BR');
  doc.setCreationDate(dados.data);
  const f = {
    normal: await doc.embedFont(StandardFonts.Helvetica),
    forte: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  for (const [n, { item, medidas, frente, arquivos }] of pecas.entries()) {
    const { vaso } = item;
    const p = doc.addPage([...A4]);
    const c: Ctx = { p, f };
    const W = A4[0] - 2 * M;

    // 1. Identificação
    let y = A4[1] - 52;
    escrever(c, `Pedido ${dados.codigo}`, M, y, { tam: 20, forte: true });
    const v = `versão ${dados.versao}`;
    escrever(c, v, A4[0] - M - f.forte.widthOfTextAtSize(v, 14), y, { tam: 14, forte: true });
    y -= 17;
    const contato = dados.atelie.whatsapp
      ? `${dados.atelie.nome}, WhatsApp ${telefoneLegivel(dados.atelie.whatsapp)}`
      : dados.atelie.nome;
    const itemN = pecas.length > 1 ? `   |   Item ${n + 1} de ${pecas.length}` : '';
    escrever(
      c,
      `${dados.data.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}   |   ${contato}${itemN}`,
      M,
      y,
      {
        cor: SUAVE,
        larguraMax: W,
      },
    );
    y -= 10;
    linha(p, M, y, A4[0] - M, y, LINHA);

    // 2. Desenhos cotados: a escala é a mesma nos dois.
    const alturaDesenho = 205;
    const maior = medidas.vaso.larguraMm;
    // A peça pode ser mais alta que o vaso: orelhas em cima e corpo embaixo.
    const total = medidas.vaso.alturaMm;
    const corpo = alturaDoCorpo(vaso);
    const esc = Math.min(alturaDesenho / total, 185 / maior);
    const base = y - 44 - alturaDesenho;
    const pe = base + corpo * esc;
    const cx1 = M + W * 0.25;
    const cx2 = M + W * 0.77;
    escrever(c, 'De frente', M, y - 18, { forte: true });
    escrever(c, 'Cortado ao meio', M + W * 0.55, y - 18, { forte: true });
    const png = await doc.embedPng(frente.png);
    const k = esc / frente.pxPorMm;
    p.drawImage(png, {
      x: cx1 - (frente.largura * k) / 2,
      y: base + (total * esc) / 2 - (frente.altura * k) / 2,
      width: frente.largura * k,
      height: frente.altura * k,
    });
    const rTopo = (vaso.diametroTopoMm / 2) * esc;
    const rBase = (vaso.diametroBaseMm / 2) * esc;
    cotaH(
      c,
      cx1 - rTopo,
      cx1 + rTopo,
      base + total * esc + 7,
      `borda ${mm(vaso.diametroTopoMm)} mm`,
    );
    if (corpo === 0)
      cotaH(c, cx1 - rBase, cx1 + rBase, base - 18, `base ${mm(vaso.diametroBaseMm)} mm`);
    const xa = cx1 + (maior / 2) * esc + 12;
    const alto = base + total * esc;
    linha(p, xa, base, xa, alto);
    for (const yy of [base, alto]) linha(p, xa - 3, yy, xa + 3, yy);
    escrever(c, `${mm(total)} mm`, xa + 5, (base + alto) / 2, { tam: 8.5 });
    desenharCorte(c, item, esc, cx2, pe);
    if (corpo > 0)
      escrever(c, 'O corte mostra só o vaso. O corpo fica embaixo dele.', cx2 - 98, base + 4, {
        tam: 8.5,
        cor: SUAVE,
      });
    y = base - 44;

    // 3. Peças
    escrever(c, 'Peças', M, y, { tam: 12, forte: true });
    y -= 20;
    const dim = (m: { larguraMm: number; profundidadeMm: number; alturaMm: number }) =>
      `${mm(m.larguraMm)} x ${mm(m.profundidadeMm)} x ${mm(m.alturaMm)}`;
    const linhaPeca = (arq: string, m: Medidas['vaso'], vol: number) => [
      arq,
      String(item.quantidade),
      item.material,
      item.cor,
      dim(m),
      `${mm(vol / 1000)} cm³`,
    ];
    y = tabela(
      c,
      y,
      [186, 34, 52, 82, 105, 56],
      [
        ['Arquivo principal', 'Qtd.', 'Material', 'Cor', 'Tamanho (mm)', 'Volume'],
        linhaPeca(arquivos.vaso, medidas.vaso, medidas.volumeVasoMm3),
        ...(arquivos.pratinho && medidas.pratinho
          ? [linhaPeca(arquivos.pratinho, medidas.pratinho, medidas.volumePratinhoMm3)]
          : []),
      ],
    );
    y -= 14;

    // 4. Ajustes
    p.drawRectangle({ x: M, y: y - 30, width: W, height: 42, color: rgb(1, 0.95, 0.86) });
    escrever(c, 'Suportes: NÃO', M + 12, y - 6, { tam: 13, forte: true });
    escrever(c, 'Modo vaso ou espiral: DESLIGADO', M + 165, y - 6, { tam: 13, forte: true });
    escrever(c, 'O modo vaso faria uma parede só e fecharia o furo de drenagem.', M + 12, y - 22, {
      tam: 9,
    });
    y -= 52;
    escrever(c, 'Ajustes sugeridos', M, y, { tam: 12, forte: true });
    escrever(c, 'Você decide pelo seu equipamento.', M + 112, y, { tam: 9, cor: SUAVE });
    y -= 20;
    y = tabela(
      c,
      y,
      [86, 86, 86, 86, 171],
      [
        ['Bico', 'Camada', 'Paredes', 'Fundo', 'Posição'],
        ajustesDoBico(dados.bicoMm, vaso.paredeMm),
      ],
    );
    escrever(c, TEMPERATURA[item.material], M, y - 2, { tam: 9, cor: SUAVE });
    if (corpo > 0) {
      y -= 13;
      escrever(c, 'Preenchimento do corpo: 15%. O volume acima já considera isso.', M, y - 2, {
        tam: 9,
        forte: true,
      });
    }
    y -= 26;

    // 5 e 6. Tolerância e aceite
    escrever(c, 'Conferência ao receber', M, y, { tam: 12, forte: true });
    for (const t of [
      'Medidas externas com diferença de até 0,5 mm.',
      'Sem camadas abertas nem fiapos soltos.',
      vaso.furos.quantidade > 0
        ? 'Furo livre em toda a espessura do fundo.'
        : 'Fundo fechado, sem falhas.',
      'Base plana: a peça não balança na mesa.',
    ]) {
      y -= 16;
      p.drawRectangle({
        x: M,
        y: y - 1,
        width: 8,
        height: 8,
        borderColor: SUAVE,
        borderWidth: 0.8,
      });
      escrever(c, t, M + 15, y);
    }
  }
  return doc.save();
}
