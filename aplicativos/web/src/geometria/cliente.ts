import type { AreaUtil, CorDisponivel, Vaso, Verificacao } from '@atelie/contratos';
import type { Correcao, PedidoInvencao } from '@atelie/nucleo';
import type { Ideia, Montagem, Tarefa } from './trabalhador.ts';

let trabalhador: Worker | undefined;
let proximo = 1;
const espera = new Map<number, { ok: (v: unknown) => void; falhou: (e: Error) => void }>();

function pedir<T>(tarefa: Tarefa): Promise<T> {
  if (!trabalhador) {
    trabalhador = new Worker(new URL('./trabalhador.ts', import.meta.url), { type: 'module' });
    trabalhador.onmessage = ({ data }) => {
      const p = espera.get(data.id);
      espera.delete(data.id);
      if (data.erro) p?.falhou(new Error(data.erro));
      else p?.ok(data.resposta);
    };
    trabalhador.onerror = () => {
      for (const p of espera.values()) p.falhou(new Error('O desenho parou de responder.'));
      espera.clear();
    };
  }
  const id = proximo++;
  return new Promise((ok, falhou) => {
    espera.set(id, { ok: ok as (v: unknown) => void, falhou });
    trabalhador?.postMessage({ id, tarefa });
  });
}

/** Uma montagem por vez. Enquanto ela roda, só o pedido mais novo fica guardado. */
export function criarFila(aoMontar: (m: Montagem, vaso: Vaso) => void, aoFalhar: () => void) {
  type Pedido = Omit<Extract<Tarefa, { tipo: 'montar' }>, 'tipo'>;
  let rodando = false;
  let guardado: Pedido | null = null;
  const rodar = async (p: Pedido) => {
    rodando = true;
    try {
      const m = await pedir<Montagem>({ tipo: 'montar', ...p });
      aoMontar(m, p.vaso);
    } catch {
      aoFalhar();
    }
    rodando = false;
    const seguinte = guardado;
    guardado = null;
    if (seguinte) rodar(seguinte);
  };
  return (p: Pedido) => {
    if (rodando) guardado = p;
    else rodar(p);
  };
}

export const corrigirVaso = (
  vaso: Vaso,
  area: AreaUtil,
  verificacao: Verificacao,
  correcao: Correcao,
) =>
  pedir<{ vaso: Vaso; resolvido: boolean }>({
    tipo: 'corrigir',
    vaso,
    area,
    verificacao,
    correcao,
  });

/** Nulo quando nenhuma tentativa passou na conferência. */
export async function inventarVaso(p: PedidoInvencao & { cores: CorDisponivel[]; vez: number }) {
  const r = await pedir<Ideia | null>({ tipo: 'inventar', ...p });
  if (!r) return null;
  const { invencao, cor, png } = r;
  const blob = new Blob([png as Uint8Array<ArrayBuffer>], { type: 'image/png' });
  return { ...invencao, cor, imagem: URL.createObjectURL(blob) };
}

export async function imagemDoVaso(vaso: Vaso, hex: string, tamanho = 360, cortar = false) {
  const png = await pedir<Uint8Array<ArrayBuffer>>({ tipo: 'imagem', vaso, hex, tamanho, cortar });
  return URL.createObjectURL(new Blob([png], { type: 'image/png' }));
}
