import { type Foto, LADO_FOTO } from '@atelie/contratos';

/** Lê a foto no próprio aparelho e guarda só os tons de cinza, em tamanho pequeno. */
export async function lerFoto(arquivo: Blob): Promise<Pick<Foto, 'colunas' | 'linhas' | 'tons'>> {
  const img = await createImageBitmap(arquivo);
  // Foto muito comprida é cortada no meio.
  const w = Math.min(img.width, img.height * 1.6);
  const h = Math.min(img.height, img.width * 1.6);
  const f = LADO_FOTO / Math.max(w, h);
  const colunas = Math.max(8, Math.round(w * f));
  const linhas = Math.max(8, Math.round(h * f));
  const tela = document.createElement('canvas');
  tela.width = colunas;
  tela.height = linhas;
  const c = tela.getContext('2d') as CanvasRenderingContext2D;
  c.imageSmoothingQuality = 'high';
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, colunas, linhas);
  c.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, colunas, linhas);
  const { data } = c.getImageData(0, 0, colunas, linhas);
  const cinza = Array.from({ length: colunas * linhas }, (_, i) => {
    const [r = 0, g = 0, b = 0] = data.subarray(i * 4, i * 4 + 3);
    return 0.3 * r + 0.59 * g + 0.11 * b;
  });
  // Estica o contraste, para o relevo usar toda a profundidade.
  const ordem = cinza.toSorted((a, b) => a - b);
  const baixo = ordem[Math.floor(ordem.length * 0.03)] ?? 0;
  const alto = Math.max(baixo + 1, ordem[Math.floor(ordem.length * 0.97)] ?? 255);
  const bytes = cinza.map((x) =>
    Math.round(255 * Math.min(1, Math.max(0, (x - baixo) / (alto - baixo)))),
  );
  return { colunas, linhas, tons: btoa(String.fromCharCode(...bytes)) };
}

export const inverterTons = (tons: string) =>
  btoa([...atob(tons)].map((c) => String.fromCharCode(255 - c.charCodeAt(0))).join(''));
