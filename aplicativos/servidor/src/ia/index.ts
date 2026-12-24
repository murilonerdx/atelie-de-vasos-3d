import {
  type AreaUtil,
  limitarVaso,
  type OpcaoVaso,
  type RespostaIA,
  type Vaso,
} from '@atelie/contratos';
import { consertar, resumir } from '../servicos/geometria.ts';
import { type Modelo, perguntarAoModelo } from './modelo.ts';
import {
  ajustarPorPalavras,
  medidasExplicitas,
  opcoesPorPalavras,
  respeitarMedidas,
} from './palavras.ts';

const VARIACOES: ((v: Vaso) => Partial<Vaso>)[] = [
  (v) => ({ barrigaMm: v.barrigaMm + 5 }),
  (v) => ({ barrigaMm: v.barrigaMm - 5 }),
  (v) => ({ textura: { ...v.textura, quantidade: v.textura.quantidade + 6 } }),
  (v) => ({ torcaoGraus: v.torcaoGraus + 25 }),
  (v) => ({ paredeMm: v.paredeMm + 0.4 }),
];

/** Conserta o que a conferência reprovaria, sem mexer nas medidas que a pessoa escreveu. */
function finalizar(opcoes: OpcaoVaso[], texto: string, area: AreaUtil) {
  const medidas = medidasExplicitas(texto);
  const vistos = new Set<string>();
  return opcoes.map((o) => {
    let vaso = consertar(respeitarMedidas(o.vaso, medidas), area, Object.keys(medidas));
    // Medidas escritas podem igualar as opções: varia algo que a pessoa não fixou.
    for (const variar of VARIACOES) {
      if (!vistos.has(JSON.stringify(vaso))) break;
      const outro = respeitarMedidas(limitarVaso({ ...o.vaso, ...variar(o.vaso) }), medidas);
      if (resumir(outro, area).resultado !== 'reprovado') vaso = outro;
    }
    vistos.add(JSON.stringify(vaso));
    return { ...o, vaso };
  });
}

export async function criarOpcoes(
  modelo: Modelo | null,
  texto: string,
  area: AreaUtil,
): Promise<RespostaIA> {
  let r: RespostaIA | undefined;
  if (modelo && (await modelo.disponivel()))
    try {
      r = { ...(await perguntarAoModelo(modelo, texto)), origem: 'modelo' };
    } catch {
      // Resposta inválida duas vezes, ou demora: segue com as palavras.
    }
  r ??= opcoesPorPalavras(texto);
  return { ...r, opcoes: finalizar(r.opcoes, texto, area) };
}

/** Palavras conhecidas primeiro: é imediato e só muda o que foi dito. */
export async function ajustar(
  modelo: Modelo | null,
  texto: string,
  atual: Vaso,
): Promise<{ vaso: Vaso; mudou: boolean; observacao: string }> {
  const porPalavras = ajustarPorPalavras(texto, atual);
  if (porPalavras) {
    const mudou = JSON.stringify(porPalavras) !== JSON.stringify(atual);
    return {
      vaso: porPalavras,
      mudou,
      observacao: mudou ? '' : 'O vaso já está no limite. Tente mudar outra medida.',
    };
  }
  if (modelo && (await modelo.disponivel()))
    try {
      const { opcoes, observacao } = await perguntarAoModelo(modelo, texto, atual);
      const vaso = opcoes[0]?.vaso;
      if (vaso) return { vaso, mudou: JSON.stringify(vaso) !== JSON.stringify(atual), observacao };
    } catch {
      // Segue para a resposta padrão.
    }
  return {
    vaso: atual,
    mudou: false,
    observacao: 'Não entendi o ajuste. Tente "mais alto", "menos torcido" ou "liso".',
  };
}
