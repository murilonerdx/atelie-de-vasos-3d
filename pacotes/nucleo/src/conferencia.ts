import {
  type AreaUtil,
  type Conferencia,
  ehCachepo,
  FAIXAS,
  type ItemConferencia,
  type Resultado,
  resultadoGeral,
  type Vaso,
  VERIFICACOES,
  type Verificacao,
} from '@atelie/contratos';
import { desvioDoPeso } from './formas.ts';
import { balancoMaximo, type Caixa, medirCaixa, paredeMinima } from './medir.ts';
import type { Malha, Motor } from './motor.ts';
import { criarPecas, type Pecas, type Qualidade } from './pecas.ts';
import { MedidaImpossivel, raioNominal, sobraEntreFuros, TAU } from './perfil.ts';

/** Limites iniciais para filamento com bico de 0,4 mm. Ajuste com docs/IMPRESSOES.md. */
export const LIMITES = {
  paredeMm: { aprovado: 1.6, atencao: 1.2 },
  balancoGraus: { aprovado: 45, atencao: 55 },
  sobraAreaMm: 5,
  furoMm: { aprovado: 6, atencao: 5 },
  entreFurosMm: 2,
  estabilidade: { aprovado: 0.45, atencao: 0.35 },
} as const;
/** Folga para o arredondamento do cálculo, bem menor do que a impressora percebe. */
const EPS = 0.01;

export interface Medidas {
  vaso: Caixa;
  pratinho: Caixa | null;
  volumeVasoMm3: number;
  volumePratinhoMm3: number;
  paredeMm: number;
  balancoGraus: number;
}

export interface VasoConferido {
  pecas: Pecas | null;
  medidas: Medidas | null;
  conferencia: Conferencia;
  resultado: Resultado;
}

const br = (n: number, casas = 1) => n.toFixed(casas).replace('.', ',');
const CORRECOES = {
  mais_alto: 'Deixar mais alto',
  fechar_borda: 'Fechar a borda',
  menos_curva: 'Suavizar a curva',
  menos_torcao: 'Torcer menos',
  engrossar: 'Engrossar a parede',
  diminuir: 'Diminuir o vaso',
  furo_maior: 'Aumentar o furo',
  menos_furos: 'Ajustar os furos',
  abrir_furo: 'Abrir um furo',
  alargar_base: 'Alargar a base',
  alargar: 'Alargar o vaso',
} as const;
export type Correcao = keyof typeof CORRECOES;

const item = (
  verificacao: Verificacao,
  resultado: Resultado,
  medido: number | null,
  mensagem: string,
  ...correcoes: Correcao[]
): ItemConferencia => ({
  verificacao,
  resultado,
  medido,
  mensagem,
  correcoes: correcoes.map((id) => ({ id, rotulo: CORRECOES[id] })),
});

export function conferir(
  motor: Motor,
  p: Vaso,
  area: AreaUtil,
  qualidade: Qualidade = 'final',
): VasoConferido {
  let pecas: Pecas;
  try {
    pecas = criarPecas(motor, p, { qualidade });
  } catch (erro) {
    if (!(erro instanceof MedidaImpossivel)) throw erro;
    const conferencia = VERIFICACOES.map((v) =>
      v === 'solido'
        ? item(v, 'reprovado', null, 'O vaso ficou estreito demais por dentro.', 'alargar')
        : item(v, 'reprovado', null, 'Só dá para conferir depois de alargar o vaso.'),
    );
    return { pecas: null, medidas: null, conferencia, resultado: 'reprovado' };
  }
  const { vaso, corpo, pratinho } = pecas;
  const medidas: Medidas = {
    vaso: medirCaixa(vaso),
    pratinho: pratinho && medirCaixa(pratinho),
    volumeVasoMm3: vaso.volumeMm3 - pecas.vazioMm3,
    volumePratinhoMm3: pratinho?.volumeMm3 ?? 0,
    paredeMm: paredeMinima(corpo, p),
    balancoGraus: Math.max(balancoMaximo(vaso), pratinho ? balancoMaximo(pratinho) : 0),
  };
  const conferencia = [
    conferirSolido(pecas),
    conferirParede(medidas.paredeMm),
    conferirBalanco(medidas.balancoGraus, p),
    conferirTamanho(medidas, area),
    conferirFuros(pecas, p),
    conferirEstabilidade(
      p.corpo === 'nenhum' ? proporcaoDaBase(p) - desvioDoPeso(p) : proporcaoDoApoio(vaso, p),
    ),
  ];
  return { pecas, medidas, conferencia, resultado: resultadoGeral(conferencia) };
}

function conferirSolido({ vaso, pratinho }: Pecas) {
  const inteiro = [vaso, pratinho].every((m) => !m || (m.fechado && m.corpos === 1));
  return inteiro
    ? item('solido', 'aprovado', null, 'O vaso é uma peça inteira, sem falhas.')
    : item(
        'solido',
        'reprovado',
        null,
        'O vaso ficou com partes soltas.',
        'menos_furos',
        'alargar',
      );
}

function conferirParede(mm: number) {
  const { aprovado, atencao } = LIMITES.paredeMm;
  if (mm >= aprovado - EPS)
    return item('parede', 'aprovado', mm, `A parede tem pelo menos ${br(mm)} mm.`);
  return mm >= atencao - EPS
    ? item('parede', 'atencao', mm, `A parede está fina: ${br(mm)} mm.`, 'engrossar')
    : item('parede', 'reprovado', mm, `A parede de ${br(mm)} mm pode quebrar.`, 'engrossar');
}

/** Maior inclinação do perfil, em graus, sem contar a textura. */
function inclinacaoNominal(p: Vaso) {
  let maior = 0;
  for (let i = 0; i < 96; i++)
    maior = Math.max(maior, Math.abs(raioNominal(p, (i + 1) / 96) - raioNominal(p, i / 96)));
  return (Math.atan2(maior * 96, p.alturaMm) * 180) / Math.PI;
}

function conferirBalanco(graus: number, p: Vaso) {
  const { aprovado, atencao } = LIMITES.balancoGraus;
  if (graus <= aprovado + EPS)
    return item('balanco', 'aprovado', graus, 'O formato se sustenta durante a impressão.');
  const correcoes: Correcao[] = ['mais_alto'];
  if (p.diametroTopoMm > p.diametroBaseMm) correcoes.push('fechar_borda');
  // Só sugere o que resolve: sem a curva, ou sem a torção, a parede precisa ficar dentro do limite.
  if (Math.abs(p.barrigaMm) >= 4 && inclinacaoNominal({ ...p, barrigaMm: 0 }) < aprovado - 5)
    correcoes.push('menos_curva');
  if (p.torcaoGraus !== 0 && p.textura.tipo !== 'lisa' && inclinacaoNominal(p) < aprovado - 5)
    correcoes.push('menos_torcao');
  return graus <= atencao + EPS
    ? item(
        'balanco',
        'atencao',
        graus,
        'O vaso se abre rápido. A impressão pode ficar áspera.',
        ...correcoes,
      )
    : item(
        'balanco',
        'reprovado',
        graus,
        'O vaso se abre rápido demais e pode desabar na impressão.',
        ...correcoes,
      );
}

function conferirTamanho(m: Medidas, area: AreaUtil) {
  const sobra = Math.min(
    ...[m.vaso, m.pratinho].flatMap((c) =>
      c
        ? [
            area.larguraMm - c.larguraMm,
            area.profundidadeMm - c.profundidadeMm,
            area.alturaMm - c.alturaMm,
          ]
        : [],
    ),
  );
  if (sobra >= LIMITES.sobraAreaMm - EPS)
    return item('tamanho', 'aprovado', sobra, 'O tamanho cabe na impressora.');
  return sobra >= 0
    ? item('tamanho', 'atencao', sobra, 'O vaso cabe na impressora, mas bem justo.', 'diminuir')
    : item(
        'tamanho',
        'reprovado',
        sobra,
        'O vaso ou o pratinho não cabe na impressora.',
        'diminuir',
      );
}

function conferirFuros({ corpo }: Pecas, p: Vaso) {
  const { quantidade, diametroMm: d } = p.furos;
  if (ehCachepo(p))
    return item(
      'furos',
      'atencao',
      0,
      'Sem furo, ele é um cachepô: a planta precisa ficar em outro vaso com furo.',
      'abrir_furo',
    );
  if (corpo.furos !== quantidade || sobraEntreFuros(p) < LIMITES.entreFurosMm)
    return item('furos', 'reprovado', d, 'Os furos ficaram perto demais.', 'menos_furos');
  return d >= LIMITES.furoMm.aprovado
    ? item('furos', 'aprovado', d, 'A água tem por onde sair.')
    : item('furos', 'atencao', d, 'O furo é pequeno e pode entupir com terra.', 'furo_maior');
}

/** Largura da base dividida pela maior largura do corpo. */
export function proporcaoDaBase(p: Vaso) {
  let maior = 0;
  for (let i = 0; i <= 96; i++) maior = Math.max(maior, raioNominal(p, i / 96));
  return p.diametroBaseMm / 2 / maior;
}

/** Menor distância do centro até a borda da área apoiada na mesa, sobre a largura do vaso. */
function proporcaoDoApoio({ vertices: v }: Malha, p: Vaso) {
  let menor = Infinity;
  for (let k = 0; k < 24; k++) {
    const [c, s] = [Math.cos((k * TAU) / 24), Math.sin((k * TAU) / 24)];
    let longe = 0;
    for (let i = 0; i < v.length; i += 3)
      if ((v[i + 2] as number) < 0.05)
        longe = Math.max(longe, (v[i] as number) * c + (v[i + 1] as number) * s);
    menor = Math.min(menor, longe);
  }
  return (menor * proporcaoDaBase(p)) / (p.diametroBaseMm / 2);
}

function conferirEstabilidade(proporcao: number) {
  const { aprovado, atencao } = LIMITES.estabilidade;
  if (proporcao >= aprovado) return item('estabilidade', 'aprovado', proporcao, 'A base é firme.');
  return proporcao >= atencao
    ? item(
        'estabilidade',
        'atencao',
        proporcao,
        'A base é estreita e o vaso pode balançar.',
        'alargar_base',
      )
    : item(
        'estabilidade',
        'reprovado',
        proporcao,
        'A base é estreita demais e o vaso pode tombar.',
        'alargar_base',
        'fechar_borda',
      );
}

const limitar = (campo: keyof typeof FAIXAS, valor: number) => {
  const { min, max } = FAIXAS[campo];
  return Math.min(max, Math.max(min, Math.round(valor * 10) / 10));
};
const rumoAZero = (v: number, passo: number) => Math.sign(v) * Math.max(0, Math.abs(v) - passo);

const PASSOS: Record<Correcao, (p: Vaso) => Partial<Vaso>> = {
  mais_alto: (p) => ({ alturaMm: limitar('alturaMm', p.alturaMm + 5) }),
  fechar_borda: (p) => ({ diametroTopoMm: limitar('diametroTopoMm', p.diametroTopoMm - 5) }),
  menos_curva: (p) => ({ barrigaMm: rumoAZero(p.barrigaMm, 2) }),
  menos_torcao: (p) => ({ torcaoGraus: rumoAZero(p.torcaoGraus, 10) }),
  engrossar: (p) => ({ paredeMm: limitar('paredeMm', p.paredeMm + 0.2) }),
  diminuir: (p) => ({
    alturaMm: limitar('alturaMm', p.alturaMm * 0.97),
    diametroTopoMm: limitar('diametroTopoMm', p.diametroTopoMm * 0.97),
    diametroBaseMm: limitar('diametroBaseMm', p.diametroBaseMm * 0.97),
    barrigaMm: limitar('barrigaMm', p.barrigaMm * 0.97),
  }),
  furo_maior: (p) => ({
    furos: { ...p.furos, diametroMm: limitar('furos.diametroMm', p.furos.diametroMm + 1) },
  }),
  // Primeiro diminui os furos até 6 mm; se ainda não couberem, tira um.
  menos_furos: (p) => ({
    furos:
      p.furos.diametroMm > 6
        ? { ...p.furos, diametroMm: Math.max(6, p.furos.diametroMm - 1) }
        : { ...p.furos, quantidade: Math.max(1, p.furos.quantidade - 1) },
  }),
  abrir_furo: (p) => ({ furos: { quantidade: 1, diametroMm: Math.max(8, p.furos.diametroMm) } }),
  alargar_base: (p) => ({ diametroBaseMm: limitar('diametroBaseMm', p.diametroBaseMm + 3) }),
  alargar: (p) => ({
    diametroBaseMm: limitar('diametroBaseMm', p.diametroBaseMm + 5),
    diametroTopoMm: limitar('diametroTopoMm', p.diametroTopoMm + 5),
    barrigaMm: p.barrigaMm < 0 ? rumoAZero(p.barrigaMm, 2) : p.barrigaMm,
  }),
};

export const ehCorrecao = (id: string): id is Correcao => Object.hasOwn(CORRECOES, id);

/** Repete a correção em passos pequenos até a verificação passar, sem sair das faixas. */
export function corrigir(
  motor: Motor,
  p: Vaso,
  verificacao: Verificacao,
  correcao: Correcao,
  area: AreaUtil,
): { vaso: Vaso; resolvido: boolean } {
  let vaso = p;
  for (let i = 0; i < 45; i++) {
    const proximo = { ...vaso, ...PASSOS[correcao](vaso) };
    if (JSON.stringify(proximo) === JSON.stringify(vaso)) break; // chegou ao limite da faixa
    vaso = proximo;
    const { conferencia } = conferir(motor, vaso, area, 'previa');
    const alvo = conferencia.find((c) => c.verificacao === verificacao);
    if (alvo?.resultado === 'aprovado') return { vaso, resolvido: true };
  }
  return { vaso, resolvido: false };
}
