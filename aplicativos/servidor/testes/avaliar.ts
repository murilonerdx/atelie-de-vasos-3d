// Mede os 40 pedidos de teste. Uso: npm run avaliar:ia [-- palavras]
import { readFileSync } from 'node:fs';
import { AREA_UTIL_PADRAO, type RespostaIA, type Vaso } from '@atelie/contratos';
import { raioNominal } from '@atelie/nucleo';
import { criarOpcoes } from '../src/ia/index.ts';
import type { Modelo } from '../src/ia/modelo.ts';
import { resumir } from '../src/servicos/geometria.ts';

type Espera = Partial<
  Record<'alturaMin' | 'alturaMax' | 'altura' | 'borda' | 'bordaMin' | 'bordaMax', number> &
    Record<'torcaoMin' | 'torcaoMax' | 'barrigaMin' | 'barrigaMax' | 'furos', number> &
    Record<'proporcaoMin' | 'paredeMin', number> & {
      tipo: string;
      pratinho: boolean;
      ambiente: string;
      largoComoAlto: boolean;
      observacao: boolean;
      vazio: boolean;
    }
>;
export const casos: { texto: string; espera: Espera }[] = JSON.parse(
  readFileSync(new URL('./pedidos-ia.json', import.meta.url), 'utf8'),
);

const torcao = (v: Vaso) => Math.abs(v.torcaoGraus);
const REGRAS: { [K in keyof Espera]-?: (v: Vaso, x: never) => boolean } = {
  alturaMin: (v, x: number) => v.alturaMm >= x,
  alturaMax: (v, x: number) => v.alturaMm <= x,
  altura: (v, x: number) => Math.abs(v.alturaMm - x) < 1,
  borda: (v, x: number) => Math.abs(v.diametroTopoMm - x) < 1,
  bordaMin: (v, x: number) => v.diametroTopoMm >= x,
  bordaMax: (v, x: number) => v.diametroTopoMm <= x,
  torcaoMin: (v, x: number) => torcao(v) >= x,
  torcaoMax: (v, x: number) => torcao(v) <= x,
  barrigaMin: (v, x: number) => v.barrigaMm >= x,
  barrigaMax: (v, x: number) => v.barrigaMm <= x,
  furos: (v, x: number) => v.furos.quantidade === x,
  proporcaoMin: (v, x: number) =>
    v.diametroBaseMm / 2 / Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => raioNominal(v, t))) >= x,
  paredeMin: (v, x: number) => v.paredeMm >= x,
  tipo: (v, x: string) => v.textura.tipo === x,
  pratinho: (v, x: boolean) => v.pratinho === x,
  ambiente: (v, x: string) => v.ambiente === x,
  largoComoAlto: (v) => v.diametroTopoMm >= v.alturaMm,
  observacao: () => true,
  vazio: () => true,
};

/** Correto = as três opções respeitam tudo o que foi pedido, são distintas e podem ser impressas. */
export function falhas(r: RespostaIA, espera: Espera): string[] {
  if (espera.vazio) return r.opcoes.length === 0 && r.observacao ? [] : ['deveria recusar'];
  const f: string[] = [];
  if (r.opcoes.length !== 3) f.push(`${r.opcoes.length} opções`);
  if (new Set(r.opcoes.map((o) => JSON.stringify(o.vaso))).size !== r.opcoes.length)
    f.push('opções repetidas');
  if (espera.observacao && !r.observacao) f.push('faltou observação');
  for (const [n, { vaso }] of r.opcoes.entries()) {
    for (const [k, x] of Object.entries(espera))
      if (!REGRAS[k as keyof Espera](vaso, x as never)) f.push(`opção ${n + 1}: ${k} ${x}`);
    if (resumir(vaso, AREA_UTIL_PADRAO).resultado === 'reprovado')
      f.push(`opção ${n + 1}: reprovada`);
  }
  return f;
}

export async function avaliar(modelo: Modelo | null, aoTerminar?: (linha: string) => void) {
  let certos = 0;
  let doModelo = 0;
  for (const { texto, espera } of casos) {
    const r = await criarOpcoes(modelo, texto, AREA_UTIL_PADRAO);
    if (r.origem === 'modelo') doModelo++;
    const f = falhas(r, espera);
    if (f.length === 0) certos++;
    aoTerminar?.(
      `${f.length ? 'ERRO' : ' ok '} [${r.origem}] ${texto}${f.length ? ` -> ${f.join('; ')}` : ''}`,
    );
  }
  return { certos, total: casos.length, doModelo };
}
