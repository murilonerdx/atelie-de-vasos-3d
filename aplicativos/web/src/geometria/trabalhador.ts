// Roda fora da tela: arrastar um controle nunca trava a página.
import {
  type AreaUtil,
  type CorDisponivel,
  corDaIdeia,
  type Invencao,
  type Vaso,
  type Verificacao,
} from '@atelie/contratos';
import {
  type Correcao,
  carregarMotor,
  codificarPNG,
  conferir,
  corDeHex,
  corrigir,
  criarPecas,
  desenhar,
  inventarAprovado,
  type Malha,
  type PedidoInvencao,
  type Qualidade,
  superficie,
  type VasoConferido,
} from '@atelie/nucleo';
import urlWasm from 'manifold-3d/manifold.wasm?url';

export type Superficie = ReturnType<typeof superficie>;
export interface Montagem extends Pick<VasoConferido, 'medidas' | 'conferencia' | 'resultado'> {
  vaso: Superficie | null;
  pratinho: Superficie | null;
}
export interface Ideia {
  invencao: Invencao;
  cor: string;
  png: Uint8Array;
}
export type Tarefa =
  | { tipo: 'montar'; vaso: Vaso; area: AreaUtil; cortar: boolean; qualidade: Qualidade }
  | {
      tipo: 'corrigir';
      vaso: Vaso;
      area: AreaUtil;
      verificacao: Verificacao;
      correcao: Correcao;
    }
  | ({ tipo: 'inventar'; cores: CorDisponivel[]; vez: number } & PedidoInvencao)
  | { tipo: 'imagem'; vaso: Vaso; hex: string; tamanho: number; cortar?: boolean };

const motor = carregarMotor(urlWasm);

async function executar(t: Tarefa) {
  const m = await motor;
  if (t.tipo === 'corrigir') return corrigir(m, t.vaso, t.verificacao, t.correcao, t.area);
  if (t.tipo === 'inventar') {
    const r = inventarAprovado(m, t);
    if (!r) return null;
    const escolhida = corDaIdeia(r.invencao.cores, t.cores, t.vez);
    const cor = corDeHex(escolhida?.hex ?? '#b9623f');
    const lado = 360;
    const png = codificarPNG(
      desenhar([{ malha: r.pecas.vaso, cor }], { largura: lado, altura: lado }),
    );
    return { invencao: r.invencao, cor: escolhida?.nome ?? '', png } satisfies Ideia;
  }
  if (t.tipo === 'imagem') {
    const { vaso, pratinho } = criarPecas(m, t.vaso, {
      qualidade: 'previa',
      cortar: t.cortar ?? false,
    });
    const cor = corDeHex(t.hex);
    const pecas = [{ malha: vaso, cor, z: pratinho ? t.vaso.fundoMm + 2 : 0 }];
    if (pratinho) pecas.push({ malha: pratinho, cor, z: 0 });
    return codificarPNG(desenhar(pecas, { largura: t.tamanho, altura: t.tamanho }));
  }
  const { pecas, medidas, conferencia, resultado } = conferir(m, t.vaso, t.area, t.qualidade);
  const mostrar =
    pecas && t.cortar ? criarPecas(m, t.vaso, { qualidade: t.qualidade, cortar: true }) : pecas;
  const pronta = (malha?: Malha | null) => (malha ? superficie(malha) : null);
  return {
    medidas,
    conferencia,
    resultado,
    vaso: pronta(mostrar?.vaso),
    pratinho: pronta(mostrar?.pratinho),
  } satisfies Montagem;
}

self.onmessage = async ({ data }: MessageEvent<{ id: number; tarefa: Tarefa }>) => {
  try {
    const resposta = await executar(data.tarefa);
    const soltar: Transferable[] = [];
    if (resposta && 'conferencia' in resposta)
      for (const s of [resposta.vaso, resposta.pratinho])
        if (s) soltar.push(s.posicoes.buffer, s.normais.buffer);
    self.postMessage({ id: data.id, resposta }, { transfer: soltar });
  } catch (erro) {
    self.postMessage({ id: data.id, erro: String(erro) });
  }
};
