import type { AreaUtil, OpcaoVaso, RespostaIA, Vaso } from '@atelie/contratos';
import { consertar } from '../servicos/geometria.ts';
import { type Modelo, perguntarAoModelo } from './modelo.ts';
import {
  ajustarPorPalavras,
  medidasExplicitas,
  opcoesPorPalavras,
  respeitarMedidas,
} from './palavras.ts';

/** Conserta o que a conferência reprovaria, sem mexer nas medidas que a pessoa escreveu. */
function finalizar(opcoes: OpcaoVaso[], texto: string, area: AreaUtil) {
  const medidas = medidasExplicitas(texto);
  return opcoes.map((o) => ({
    ...o,
    vaso: consertar(respeitarMedidas(o.vaso, medidas), area, Object.keys(medidas)),
  }));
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
  if (porPalavras) return { vaso: porPalavras, mudou: true, observacao: '' };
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
