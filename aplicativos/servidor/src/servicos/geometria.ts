import { createHash } from 'node:crypto';
import type { AreaUtil, Material, Vaso } from '@atelie/contratos';
import { PLANTAS, pesoGramas } from '@atelie/contratos';
import {
  carregarMotor,
  codificarPNG,
  conferir,
  corDeHex,
  corrigir,
  desenhar,
  ehCorrecao,
  inventarAprovado,
  type Medidas,
  type Pecas,
  type PedidoInvencao,
  type Planta,
  plantado,
  type VasoConferido,
} from '@atelie/nucleo';

const motor = await carregarMotor();

export const hashVaso = (v: Vaso) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

type Resumo = Pick<VasoConferido, 'medidas' | 'conferencia' | 'resultado'>;
const resumos = new Map<string, Resumo>();
const imagens = new Map<string, Buffer>();
function lembrar<T>(mapa: Map<string, T>, chave: string, max: number, criar: () => T): T {
  const pronto = mapa.get(chave);
  if (pronto) return pronto;
  const novo = criar();
  if (mapa.size >= max) mapa.delete(mapa.keys().next().value as string);
  mapa.set(chave, novo);
  return novo;
}

/** Sempre com a peça final: é a mesma que vai para o fornecedor. */
export const conferirFinal = (vaso: Vaso, area: AreaUtil) => conferir(motor, vaso, area, 'final');

export function resumir(vaso: Vaso, area: AreaUtil): Resumo {
  return lembrar(resumos, hashVaso(vaso) + JSON.stringify(area), 500, () => {
    const { medidas, conferencia, resultado } = conferirFinal(vaso, area);
    return { medidas, conferencia, resultado };
  });
}

export const pesoTotal = (m: Medidas, material: Material) =>
  pesoGramas(m.volumeVasoMm3 + m.volumePratinhoMm3, material);

/** Vaso com o pratinho ao lado, para o pacote e a vitrine. */
export function imagemDasPecas(
  { vaso, pratinho }: Pecas,
  medidas: Medidas,
  hex: string,
  largura = 900,
  altura = 700,
) {
  const cor = corDeHex(hex);
  const x = medidas.vaso.larguraMm / 2 + (medidas.pratinho?.larguraMm ?? 0) / 2 + 12;
  const pecas = [{ malha: vaso, cor }, ...(pratinho ? [{ malha: pratinho, cor, x }] : [])];
  return Buffer.from(
    codificarPNG(desenhar(pecas, { largura, altura, fundo: corDeHex('#edf1ee') })),
  );
}

/** Imagem da vitrine: o vaso sobre o pratinho, como fica em uso. */
export function imagemMontada(vaso: Vaso, hex: string, area: AreaUtil) {
  return lembrar(imagens, hashVaso(vaso) + hex, 60, () => {
    const { pecas } = conferir(motor, vaso, area, 'previa');
    if (!pecas) return Buffer.alloc(0);
    const cor = corDeHex(hex);
    const z = pecas.pratinho ? vaso.fundoMm + 2 : 0;
    const lista = [
      { malha: pecas.vaso, cor, z },
      ...(pecas.pratinho ? [{ malha: pecas.pratinho, cor }] : []),
    ];
    return Buffer.from(codificarPNG(desenhar(lista, { largura: 720, altura: 560 })));
  });
}

const PLANTAS_DA_FOTO = Object.keys(PLANTAS) as Planta[];
/** Foto da vitrine, com uma planta de exemplo. O mesmo vaso recebe sempre a mesma planta. */
export function imagemPlantada(vaso: Vaso, hex: string, area: AreaUtil, planta?: Planta) {
  const hash = hashVaso(vaso);
  const n = Number.parseInt(hash.slice(0, 6), 16);
  const escolhida = planta ?? (PLANTAS_DA_FOTO[n % PLANTAS_DA_FOTO.length] as Planta);
  return lembrar(imagens, hash + hex + escolhida, 60, () => {
    const { pecas } = conferir(motor, vaso, area, 'previa');
    if (!pecas) return Buffer.alloc(0);
    const cena = plantado(vaso, pecas, hex, escolhida, n);
    return Buffer.from(codificarPNG(desenhar(cena, { largura: 720, altura: 560 })));
  });
}

/** Inventa um vaso que passa em todas as conferências, ou nulo se não achar. */
export const inventarUm = (pedido: PedidoInvencao) =>
  inventarAprovado(motor, pedido)?.invencao ?? null;

/** Tenta as correções sugeridas pela conferência, sem tocar nos campos `fixos`. */
export function consertar(vaso: Vaso, area: AreaUtil, fixos: string[] = []): Vaso {
  let atual = vaso;
  for (let i = 0; i < 4; i++) {
    const { resultado, conferencia } = conferir(motor, atual, area, 'previa');
    if (resultado !== 'reprovado') return atual;
    const alvo = conferencia.find((c) => c.resultado === 'reprovado' && c.correcoes.length > 0);
    if (!alvo) break;
    let tentativa: Vaso | undefined;
    for (const { id } of alvo.correcoes) {
      if (!ehCorrecao(id)) continue;
      const r = corrigir(motor, atual, alvo.verificacao, id, area);
      if (r.resolvido && fixos.every((f) => r.vaso[f as keyof Vaso] === atual[f as keyof Vaso])) {
        tentativa = r.vaso;
        break;
      }
    }
    if (!tentativa) break;
    atual = tentativa;
  }
  return conferir(motor, atual, area, 'previa').resultado === 'reprovado' ? vaso : atual;
}
