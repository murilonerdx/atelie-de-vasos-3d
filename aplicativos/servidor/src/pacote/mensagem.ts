import { type Material, temPratinho, type Vaso } from '@atelie/contratos';
import type { Medidas } from '@atelie/nucleo';

export interface ItemPacote {
  vaso: Vaso;
  cor: string;
  corHex: string;
  material: Material;
  quantidade: number;
}
export interface DadosPacote {
  codigo: string;
  versao: number;
  data: Date;
  atelie: { nome: string; whatsapp: string };
  bicoMm: number;
  itens: ItemPacote[];
}

export const mm = (n: number) =>
  n.toLocaleString('pt-BR', { maximumFractionDigits: 1, useGrouping: false });

export function telefoneLegivel(n: string) {
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(n);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : n;
}

export function mensagemFornecedor(d: DadosPacote, medidas: Medidas[]) {
  const pecas = d.itens.map((i, n) => {
    const c = (medidas[n] as Medidas).vaso;
    const titulo = d.itens.length > 1 ? `Item ${n + 1}\n` : '';
    const pratinhos = temPratinho(i.vaso) ? ` e ${i.quantidade} pratinho(s)` : '';
    return `${titulo}Peças: ${i.quantidade} vaso(s)${pratinhos}
Material: ${i.material}   Cor: ${i.cor}
Tamanho do vaso: ${mm(c.larguraMm)} x ${mm(c.profundidadeMm)} x ${mm(c.alturaMm)} mm`;
  });
  const troca =
    d.versao > 1
      ? `\nEsta versão substitui as anteriores. Por favor, descarte a v${d.versao - 1}.\n`
      : '';
  return `Olá! Segue o pedido ${d.codigo}, versão ${d.versao}.
${troca}
${pecas.join('\n\n')}

O arquivo principal é o .3mf, já em milímetros. O .stl é reserva.
Imprimir de pé, sem suportes e com o modo vaso desligado.

Pode me confirmar o preço, o prazo e se as medidas aparecem iguais aí?`;
}
