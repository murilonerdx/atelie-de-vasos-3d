import {
  type AreaUtil,
  type Invencao,
  inventar,
  type NomeEstetica,
  ramificar,
} from '@atelie/contratos';
import { conferir } from './conferencia.ts';
import type { Motor } from './motor.ts';

export interface PedidoInvencao {
  estetica: NomeEstetica | null;
  /** Vaso de onde sai a variação. Nulo cria do zero. */
  mae: Pick<Invencao, 'vaso' | 'cores'> | null;
  semente: number;
  area: AreaUtil;
}
const TENTATIVAS = 10;
const SALTO = 7919;

/** Inventa até achar um vaso aprovado em todas as conferências de impressão. */
export function inventarAprovado(motor: Motor, { estetica, mae, semente, area }: PedidoInvencao) {
  for (let i = 0; i < TENTATIVAS; i++) {
    const s = semente + i * SALTO;
    const invencao = mae ? ramificar(mae.vaso, s, mae.cores) : inventar(estetica, s);
    const r = conferir(motor, invencao.vaso, area);
    if (r.resultado === 'aprovado' && r.pecas) return { invencao, ...r, pecas: r.pecas };
  }
  return null;
}
