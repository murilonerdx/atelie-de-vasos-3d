import { esquemaVasoSalvo, type Vaso, VERSAO_ESQUEMA_VASO } from '@atelie/contratos';
import type { Conexao } from '../banco/index.ts';
import { ErroDeUso } from '../erros.ts';
import { areaUtil } from './configuracoes.ts';
import { hashVaso, resumir } from './geometria.ts';

/** Linha pronta para gravar. Vaso reprovado não vai para a vitrine. */
export function linhaVaso(db: Conexao, dados: unknown) {
  const v = esquemaVasoSalvo.parse(dados);
  if (v.publicado && resumir(v.parametros, areaUtil(db)).resultado === 'reprovado')
    throw new ErroDeUso(
      'Este vaso foi reprovado na conferência e não pode ir para a vitrine.',
      409,
    );
  return {
    ...v,
    versaoEsquema: VERSAO_ESQUEMA_VASO,
    hashGeometria: hashVaso(v.parametros as Vaso),
  };
}
