// Transforma uma imagem em silhueta para virar relevo. Serve ao navegador e ao servidor.
import { unzlibSync } from 'fflate';

export interface ImagemRgba {
  largura: number;
  altura: number;
  rgba: Uint8Array | Uint8ClampedArray;
}
type Ponto = [number, number];

/** Separa claro e escuro pelo ponto que mais distingue os dois grupos (Otsu). */
function corte(tons: Uint8Array) {
  const hist = new Float64Array(256);
  for (const t of tons) hist[t] = (hist[t] as number) + 1;
  let soma = 0;
  for (let i = 0; i < 256; i++) soma += i * (hist[i] as number);
  let [n0, s0, melhor, limiar] = [0, 0, -1, 128];
  for (let i = 0; i < 255; i++) {
    n0 += hist[i] as number;
    s0 += i * (hist[i] as number);
    const n1 = tons.length - n0;
    if (!n0 || !n1) continue;
    const d = n0 * n1 * (s0 / n0 - (soma - s0) / n1) ** 2;
    if (d > melhor) [melhor, limiar] = [d, i];
  }
  return limiar;
}

/** Tira pontos que quase não mudam a linha (Douglas-Peucker). */
function simplificar(p: Ponto[], tol: number): Ponto[] {
  const manter = new Uint8Array(p.length);
  const meio = Math.floor(p.length / 2);
  manter[0] = manter[meio] = 1;
  const pilha: [number, number][] = [
    [0, meio],
    [meio, p.length],
  ];
  while (pilha.length > 0) {
    const [a, b] = pilha.pop() as [number, number];
    const [ax, ay] = p[a] as Ponto;
    const [bx, by] = p[b % p.length] as Ponto;
    const L = Math.hypot(bx - ax, by - ay) || 1;
    let [pior, onde] = [tol, -1];
    for (let i = a + 1; i < b; i++) {
      const [x, y] = p[i] as Ponto;
      const d = Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / L;
      if (d > pior) [pior, onde] = [d, i];
    }
    if (onde < 0) continue;
    manter[onde] = 1;
    pilha.push([a, onde], [onde, b]);
  }
  return p.filter((_, i) => manter[i]);
}

/**
 * Devolve contornos de 0 a 1000 (y para cima), ou `null` se não houver um desenho claro.
 * Fundo transparente: vale o que é opaco. Fundo cheio: vale o que difere dos cantos.
 */
export function tracarLogo(
  { largura: w, altura: h, rgba }: ImagemRgba,
  { inverter = false } = {},
): number[][] | null {
  const n = w * h;
  let transparentes = 0;
  for (let i = 0; i < n; i++) if ((rgba[i * 4 + 3] as number) < 128) transparentes++;
  const dentro = new Uint8Array(n);
  if (transparentes > n * 0.02) {
    for (let i = 0; i < n; i++) dentro[i] = (rgba[i * 4 + 3] as number) >= 128 ? 1 : 0;
  } else {
    const tons = new Uint8Array(n);
    for (let i = 0; i < n; i++)
      tons[i] =
        (rgba[i * 4] as number) * 0.299 +
        (rgba[i * 4 + 1] as number) * 0.587 +
        (rgba[i * 4 + 2] as number) * 0.114;
    const limiar = corte(tons);
    const cantos = [0, w - 1, n - w, n - 1].filter((i) => (tons[i] as number) > limiar).length;
    const fundoClaro = cantos >= 2;
    for (let i = 0; i < n; i++) dentro[i] = (tons[i] as number) > limiar === fundoClaro ? 0 : 1;
  }
  if (inverter) for (let i = 0; i < n; i++) dentro[i] = dentro[i] ? 0 : 1;

  // Segue a fronteira entre pontos cheios e vazios, com o cheio sempre à direita.
  const cheio = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h && dentro[y * w + x] === 1;
  const saidas = new Map<number, number[]>();
  const id = (x: number, y: number) => y * (w + 1) + x;
  const aresta = (a: number, b: number) => {
    const s = saidas.get(a);
    if (s) s.push(b);
    else saidas.set(a, [b]);
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!cheio(x, y)) continue;
      if (!cheio(x, y - 1)) aresta(id(x, y), id(x + 1, y));
      if (!cheio(x + 1, y)) aresta(id(x + 1, y), id(x + 1, y + 1));
      if (!cheio(x, y + 1)) aresta(id(x + 1, y + 1), id(x, y + 1));
      if (!cheio(x - 1, y)) aresta(id(x, y + 1), id(x, y));
    }
  const voltas: Ponto[][] = [];
  for (const [inicio] of saidas) {
    while (saidas.get(inicio)?.length) {
      const volta: Ponto[] = [];
      let k = inicio;
      do {
        volta.push([k % (w + 1), Math.floor(k / (w + 1))]);
        const s = saidas.get(k) as number[];
        k = s.pop() as number;
      } while (k !== inicio && saidas.get(k)?.length);
      voltas.push(volta);
    }
  }
  const area = (p: Ponto[]) =>
    Math.abs(
      p.reduce((s, [x, y], i) => {
        const [u, v] = p[(i + 1) % p.length] as Ponto;
        return s + x * v - u * y;
      }, 0) / 2,
    );
  const grandes = voltas
    .map((v) => ({ v, a: area(v) }))
    .filter(({ a }) => a > n * 0.0004)
    .sort((x, y) => y.a - x.a)
    .slice(0, 80);
  if (grandes.length === 0 || (grandes[0]?.a ?? 0) > n * 0.985) return null;

  // Suaviza os degraus dos pontos da imagem antes de simplificar.
  const lisas = grandes.map(({ v }) =>
    v.map((_, i): Ponto => {
      let [x, y] = [0, 0];
      for (let k = -2; k <= 2; k++) {
        const q = v[(i + k + v.length) % v.length] as Ponto;
        x += q[0] / 5;
        y += q[1] / 5;
      }
      return [x, y];
    }),
  );
  const xs = lisas.flat().map((p) => p[0]);
  const ys = lisas.flat().map((p) => p[1]);
  const lim = (v: number[]) =>
    v.reduce(([a, b], x) => [Math.min(a, x), Math.max(b, x)], [Infinity, -Infinity]) as Ponto;
  const [x0, x1] = lim(xs);
  const [y0, y1] = lim(ys);
  const lado = Math.max(x1 - x0, y1 - y0);
  for (let tol = lado / 700; tol < lado / 20; tol *= 1.6) {
    const contornos = lisas
      .map((v) => simplificar(v, tol))
      .filter((v) => v.length >= 3)
      .map((v) =>
        v.flatMap(([x, y]) => [
          Math.round(((x - x0) / lado) * 1000),
          Math.round(((y1 - y) / lado) * 1000),
        ]),
      );
    if (contornos.every((c) => c.length <= 1200) && contornos.flat().length <= 6000)
      return contornos.length > 0 ? contornos : null;
  }
  return null;
}

/** Lê PNG comum (8 bits, sem entrelaçar). Outros formatos passam antes pelo navegador. */
export function lerPNG(arquivo: Uint8Array): ImagemRgba {
  const dv = new DataView(arquivo.buffer, arquivo.byteOffset, arquivo.byteLength);
  if (arquivo.length < 33 || dv.getUint32(0) !== 0x89504e47)
    throw new Error('Este arquivo não é um PNG.');
  const largura = dv.getUint32(16);
  const altura = dv.getUint32(20);
  const [bits, tipo, , , entrelacado] = arquivo.subarray(24, 29);
  const canais = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[tipo as number];
  if (bits !== 8 || entrelacado || !canais)
    throw new Error('Este PNG usa um formato incomum. Salve de novo como PNG de 8 bits.');
  if (largura * altura > 16_000_000) throw new Error('A imagem é grande demais.');
  const blocos: Uint8Array[] = [];
  let paleta = new Uint8Array();
  let alfa = new Uint8Array();
  for (let o = 8; o + 8 <= arquivo.length; ) {
    const n = dv.getUint32(o);
    const nome = String.fromCharCode(...arquivo.subarray(o + 4, o + 8));
    const dados = arquivo.slice(o + 8, o + 8 + n);
    if (nome === 'IDAT') blocos.push(dados);
    if (nome === 'PLTE') paleta = dados;
    if (nome === 'tRNS') alfa = dados;
    if (nome === 'IEND') break;
    o += n + 12;
  }
  const junto = new Uint8Array(blocos.reduce((n, b) => n + b.length, 0));
  let fim = 0;
  for (const b of blocos) {
    junto.set(b, fim);
    fim += b.length;
  }
  const linha = largura * canais;
  const bruto = unzlibSync(junto, { out: new Uint8Array((linha + 1) * altura) });
  const px = new Uint8Array(linha * altura);
  for (let y = 0; y < altura; y++) {
    const filtro = bruto[y * (linha + 1)];
    for (let x = 0; x < linha; x++) {
      const a = x >= canais ? (px[y * linha + x - canais] as number) : 0;
      const b = y > 0 ? (px[(y - 1) * linha + x] as number) : 0;
      const c = x >= canais && y > 0 ? (px[(y - 1) * linha + x - canais] as number) : 0;
      let soma = 0;
      if (filtro === 1) soma = a;
      else if (filtro === 2) soma = b;
      else if (filtro === 3) soma = (a + b) >> 1;
      else if (filtro === 4) {
        const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
        soma = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * linha + x] = (bruto[y * (linha + 1) + 1 + x] as number) + soma;
    }
  }
  const rgba = new Uint8Array(largura * altura * 4);
  for (let i = 0; i < largura * altura; i++) {
    const v = px.subarray(i * canais, i * canais + canais) as unknown as number[];
    const v0 = v[0] as number;
    if (tipo === 3) rgba.set([...paleta.subarray(v0 * 3, v0 * 3 + 3), alfa[v0] ?? 255], i * 4);
    else if (canais <= 2) rgba.set([v0, v0, v0, canais === 2 ? (v[1] as number) : 255], i * 4);
    else
      rgba.set([v0, v[1] as number, v[2] as number, canais === 4 ? (v[3] as number) : 255], i * 4);
  }
  return { largura, altura, rgba };
}
