import {
  AREA_UTIL_PADRAO,
  type AreaUtil,
  CHAVES_DE_PRECO,
  type ChaveConfiguracao,
  CONFIGURACOES,
  type Configuracoes,
  type Custos,
  MATERIAIS,
  type Material,
} from '@atelie/contratos';
import { eq } from 'drizzle-orm';
import { configuracoes, fornecedores } from '../banco/esquema.ts';
import type { Conexao } from '../banco/index.ts';
import { ErroDeUso } from '../erros.ts';
import { validarDadosPix } from '../pix.ts';

export function lerConfiguracoes(db: Conexao) {
  const valores = Object.fromEntries(
    Object.entries(CONFIGURACOES).map(([k, c]) => [k, c.inicial]),
  ) as unknown as Configuracoes;
  const aConferir = new Set<ChaveConfiguracao>(
    (Object.keys(CONFIGURACOES) as ChaveConfiguracao[]).filter((k) => CONFIGURACOES[k].exemplo),
  );
  for (const { chave, valor, conferidoPeloDono } of db.select().from(configuracoes).all()) {
    if (!(chave in CONFIGURACOES)) continue;
    Object.assign(valores, { [chave]: valor });
    if (conferidoPeloDono) aConferir.delete(chave);
  }
  return {
    valores,
    aConferir: [...aConferir],
    /** Falso enquanto houver valor de exemplo no cálculo: o cliente não vê preço inventado. */
    precoConferido: !CHAVES_DE_PRECO.some((k) => aConferir.has(k)),
  };
}

/** Salvar um valor é o ato de conferir: o dono viu e confirmou. */
export function salvarConfiguracoes(db: Conexao, mudancas: Partial<Configuracoes>) {
  const { valores } = lerConfiguracoes(db);
  const novo = { ...valores, ...mudancas };
  if (novo.margemPct + novo.taxasPct >= 100)
    throw new ErroDeUso('Margem e taxas somadas precisam ficar abaixo de 100%.');
  if (novo.pixChave || novo.pixNome || novo.pixCidade) {
    const erro = validarDadosPix(novo);
    if (erro) throw new ErroDeUso(erro);
  }
  for (const [k, valor] of Object.entries(mudancas)) {
    if (valor === undefined) continue;
    const chave = k as ChaveConfiguracao;
    db.insert(configuracoes)
      .values({ chave, valor, conferidoPeloDono: true })
      .onConflictDoUpdate({
        target: configuracoes.chave,
        set: { valor, conferidoPeloDono: true },
      })
      .run();
  }
}

export const fornecedorPadrao = (db: Conexao) =>
  db.select().from(fornecedores).where(eq(fornecedores.padrao, true)).get() ??
  db.select().from(fornecedores).get();

export const areaUtil = (db: Conexao): AreaUtil =>
  fornecedorPadrao(db)?.areaUtil ?? AREA_UTIL_PADRAO;

export const materiaisDisponiveis = (db: Conexao): Material[] =>
  fornecedorPadrao(db)?.materiais ?? MATERIAIS.filter((m) => m !== 'ASA');

/** Custos sugeridos para uma unidade, a partir do peso estimado. */
export const custosSugeridos = (c: Configuracoes, gramas: number): Custos => ({
  fornecedorCentavos: Math.max(
    c.fornecedorMinimoCentavos,
    Math.round(gramas * c.fornecedorCentavosPorGrama),
  ),
  freteCentavos: c.freteCentavos,
  embalagemCentavos: c.embalagemCentavos,
  acabamentoMinutos: c.acabamentoMinutos,
  valorHoraCentavos: c.valorHoraCentavos,
  plantaCentavos: c.plantaCentavos,
  reservaPct: c.reservaPct,
  margemPct: c.margemPct,
  taxasPct: c.taxasPct,
});
