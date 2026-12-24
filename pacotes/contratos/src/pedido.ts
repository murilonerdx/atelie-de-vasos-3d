import { z } from 'zod';

export const SITUACOES = [
  'novo',
  'em_analise',
  'aprovado',
  'pago',
  'enviado_ao_fornecedor',
  'impresso',
  'acabamento',
  'pronto',
  'entregue',
  'cancelado',
] as const;
export const esquemaSituacao = z.enum(SITUACOES);
export type Situacao = z.infer<typeof esquemaSituacao>;

export const NOME_SITUACAO: Record<Situacao, string> = {
  novo: 'Novo',
  em_analise: 'Em análise',
  aprovado: 'Aprovado',
  pago: 'Pago',
  enviado_ao_fornecedor: 'Enviado ao fornecedor',
  impresso: 'Impresso',
  acabamento: 'Acabamento',
  pronto: 'Pronto',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

export type Mudanca = { permitida: true } | { permitida: false; motivo: string };

/** O pedido avança uma etapa por vez. Cancelar depois do envio ao fornecedor exige uma nota. */
export function conferirMudanca(de: Situacao, para: Situacao, nota = ''): Mudanca {
  if (de === 'entregue' || de === 'cancelado')
    return { permitida: false, motivo: 'Este pedido já foi encerrado.' };
  if (para === 'cancelado') {
    const jaEnviado = SITUACOES.indexOf(de) >= SITUACOES.indexOf('enviado_ao_fornecedor');
    return jaEnviado && !nota.trim()
      ? { permitida: false, motivo: 'O pedido já foi ao fornecedor. Escreva o motivo.' }
      : { permitida: true };
  }
  return SITUACOES.indexOf(para) === SITUACOES.indexOf(de) + 1
    ? { permitida: true }
    : { permitida: false, motivo: 'O pedido avança uma etapa por vez.' };
}
