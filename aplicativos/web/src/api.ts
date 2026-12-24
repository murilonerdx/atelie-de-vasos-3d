import type {
  AreaUtil,
  Conferencia,
  Configuracoes,
  CorDisponivel,
  Custos,
  Material,
  Preco,
  Resultado,
  Situacao,
  Vaso,
} from '@atelie/contratos';
import { useCallback, useEffect, useState } from 'react';

export class ErroApi extends Error {
  readonly codigo: number;
  readonly campos: Record<string, string>;
  constructor(mensagem: string, codigo: number, campos: Record<string, string> = {}) {
    super(mensagem);
    this.codigo = codigo;
    this.campos = campos;
  }
}

/** Quem cuida do login troca esta função, para levar a pessoa de volta à entrada. */
export const sessao = { aoVencer: () => {} };

async function chamar(metodo: string, caminho: string, corpo?: unknown) {
  let r: Response;
  try {
    r = await fetch(`/api${caminho}`, {
      method: metodo,
      ...(corpo === undefined
        ? {}
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }),
    });
  } catch {
    throw new ErroApi('Sem conexão. Confira a internet e tente de novo.', 0);
  }
  if (r.ok) return r;
  if (r.status === 401 && caminho.startsWith('/painel')) sessao.aoVencer();
  const e = await r.json().catch(() => null);
  throw new ErroApi(e?.mensagem ?? 'Algo falhou. Tente de novo.', r.status, e?.campos);
}
export const api = {
  ler: async <T>(caminho: string): Promise<T> => (await chamar('GET', caminho)).json(),
  enviar: async <T>(caminho: string, corpo?: unknown, metodo = 'POST'): Promise<T> =>
    (await chamar(metodo, caminho, corpo)).json(),
  baixar: async (caminho: string, corpo?: unknown) => {
    const r = await chamar(corpo === undefined ? 'GET' : 'POST', caminho, corpo);
    const nome = /filename="([^"]+)"/.exec(r.headers.get('content-disposition') ?? '')?.[1];
    const url = URL.createObjectURL(await r.blob());
    const a = Object.assign(document.createElement('a'), {
      href: url,
      download: nome ?? 'arquivo',
    });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },
};
export const mensagemDe = (e: unknown) =>
  e instanceof Error ? e.message : 'Algo falhou. Tente de novo.';

/** Busca com carregando, erro e "buscar de novo". */
export function useBusca<T>(caminho: string | null) {
  const [estado, mudar] = useState<{ dados?: T; erro?: ErroApi }>({});
  const buscar = useCallback(async () => {
    if (!caminho) return;
    try {
      mudar({ dados: await api.ler<T>(caminho) });
    } catch (e) {
      mudar({ erro: e as ErroApi });
    }
  }, [caminho]);
  useEffect(() => {
    buscar();
  }, [buscar]);
  return { ...estado, carregando: !estado.dados && !estado.erro, buscar };
}

export interface Loja {
  nome: string;
  whatsapp: string;
  cores: CorDisponivel[];
  materiais: Material[];
  areaUtil: AreaUtil;
}
export interface VasoVitrine {
  id: string;
  nome: string;
  cor: string;
  vaso: Vaso;
  precoCentavos: number | null;
}
export interface PedidoPublico {
  codigo: string;
  situacao: Situacao;
  criadoEm: string;
  prazo: string | null;
  totalCentavos: number | null;
  itens: {
    alturaMm: number;
    larguraMm: number;
    cor: string;
    material: Material;
    quantidade: number;
    precoCentavos: number | null;
  }[];
  pix: { copiaECola: string; recebedor: string; qr: string } | null;
}
export interface Tarefas {
  aprovar: number;
  receber: number;
  enviar: number;
  noFornecedor: number;
  acabar: number;
  entregar: number;
  configurar: {
    valoresAConferir: number;
    semWhatsapp: boolean;
    semPix: boolean;
    semFornecedor: boolean;
  };
  backupAtrasado: boolean;
}
export interface LinhaPedido {
  id: string;
  codigo: string;
  situacao: Situacao;
  totalCentavos: number | null;
  prazo: string | null;
  criadoEm: string;
  cliente: string;
}
export interface Fornecedor {
  id: string;
  nome: string;
  whatsapp: string;
  areaUtil: AreaUtil;
  materiais: Material[];
  bicoMm: number;
  padrao: boolean;
}
export interface Pacote {
  id: string;
  versao: number;
  arquivo: string;
  criadoEm: string;
  mensagem: string;
}
export interface ItemPainel {
  id: string;
  parametros: Vaso;
  cor: string;
  material: Material;
  quantidade: number;
  precoCentavos: number | null;
  custos: Custos;
  gramas: number;
  resultado: Resultado;
  conferencia: Conferencia;
  precoSugerido: Preco;
}
export interface PedidoPainel extends Omit<LinhaPedido, 'cliente'> {
  observacoes: string;
  endereco: string;
  clienteId: string | null;
  cliente: { id: string; nome: string; whatsapp: string } | null;
  pedidosDaPessoa: string[];
  itens: ItemPainel[];
  eventos: { id: string; de: Situacao | null; para: Situacao; quando: string; nota: string }[];
  pacotes: Pacote[];
  fornecedor: Fornecedor | null;
  precoConferido: boolean;
}
export interface VasoSalvo {
  id: string;
  nome: string;
  parametros: Vaso;
  cor: string;
  publicado: boolean;
  resultado?: Resultado;
}
export interface RespostaConfiguracoes {
  valores: Configuracoes;
  aConferir: (keyof Configuracoes)[];
  precoConferido: boolean;
}
