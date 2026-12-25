import {
  type AreaUtil,
  type CorDisponivel,
  ESTETICAS,
  ESTILOS_ARTE,
  type EstiloArte,
  esquemaArte,
  type Invencao,
  MISTURAS,
  type Mistura,
  type NomeEstetica,
  SEMENTE_MAXIMA,
  type Vaso,
} from '@atelie/contratos';
import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { Aviso, Botao } from '../componentes/basicos.tsx';
import { inventarVaso } from '../geometria/cliente.ts';
import { useEditor } from './estado.ts';

const QUANTAS = 6;
interface Ideia extends Invencao {
  imagem: string;
  cor: string;
}
interface Rodada {
  titulo: string;
  ideias: Ideia[];
}
interface Estado {
  estetica: NomeEstetica | null;
  /** Caminho das ramificações, da primeira rodada até a atual. */
  rodadas: Rodada[];
  fazendo: boolean;
  erro: string;
}
const useIdeias = create<Estado>(() => ({
  estetica: null,
  rodadas: [],
  fazendo: false,
  erro: '',
}));

const sortear = () => Math.floor(Math.random() * SEMENTE_MAXIMA);

const Faixa = ({
  rotulo,
  valor,
  min,
  max,
  passo,
  aoMudar,
}: {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  passo: number;
  aoMudar: (v: number) => void;
}) => (
  <label className="block">
    {rotulo}
    <input
      type="range"
      min={min}
      max={max}
      step={passo}
      value={valor}
      onChange={(e) => aoMudar(Number(e.target.value))}
      className="deslizante w-full"
      style={{ '--parte': `${((valor - min) / (max - min)) * 100}%` } as React.CSSProperties}
    />
  </label>
);

function AjustarDesenho() {
  const { vaso, mudar, trocar } = useEditor();
  const { arte } = vaso;
  const usar = (estilo: EstiloArte) =>
    trocar({
      ...vaso,
      textura: { ...vaso.textura, tipo: 'lisa' },
      torcaoGraus: vaso.arte || vaso.formato !== 'redondo' ? vaso.torcaoGraus : 0,
      arte: arte ? { ...arte, estilo } : esquemaArte.parse({ estilo, semente: sortear() }),
    });
  const parte = (p: Partial<NonNullable<Vaso['arte']>>, chave: string) =>
    arte && mudar({ arte: { ...arte, ...p } }, `arte.${chave}`);
  return (
    <>
      <h2 className="border-t border-linha pt-4 text-18">Escolher o desenho</h2>
      {arte && (
        <div className="flex flex-col gap-2 rounded-painel bg-fundo p-3">
          <div className="flex flex-wrap gap-2">
            <Botao className="flex-1" onClick={() => parte({ semente: sortear() }, 'semente')}>
              Outro sorteio
            </Botao>
            <Botao className="flex-1" onClick={() => trocar({ ...vaso, arte: null })}>
              Tirar desenho
            </Botao>
          </div>
          <Faixa
            rotulo="Tamanho do desenho"
            min={0.5}
            max={2}
            passo={0.05}
            valor={arte.escala}
            aoMudar={(escala) => parte({ escala }, 'escala')}
          />
          <Faixa
            rotulo="Quanto salta"
            min={0.8}
            max={3}
            passo={0.1}
            valor={arte.profundidadeMm}
            aoMudar={(profundidadeMm) => parte({ profundidadeMm }, 'profundidadeMm')}
          />
          <Faixa
            rotulo="Girar em volta"
            min={-0.5}
            max={0.5}
            passo={0.02}
            valor={arte.inclinacao}
            aoMudar={(inclinacao) => parte({ inclinacao }, 'inclinacao')}
          />
          <label className="flex flex-col gap-1">
            Misturar com outro desenho
            <select
              value={arte.mistura?.estilo ?? (arte.mistura ? 'liso' : '')}
              onChange={(e) => {
                const v = e.target.value;
                const jeito = arte.mistura?.jeito ?? 'ondulado';
                const estilo = v === 'liso' ? null : (v as EstiloArte);
                parte({ mistura: v === '' ? null : { estilo, jeito } }, 'mistura');
              }}
              className="min-h-11 rounded-campo border border-campo bg-superficie px-3"
            >
              <option value="">Não misturar</option>
              <option value="liso">Parte lisa</option>
              {Object.entries(ESTILOS_ARTE).map(([id, nome]) => (
                <option key={id} value={id}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
          {arte.mistura && (
            <label className="flex flex-col gap-1">
              Jeito de misturar
              <select
                value={arte.mistura.jeito}
                onChange={(e) =>
                  arte.mistura &&
                  parte({ mistura: { ...arte.mistura, jeito: e.target.value as Mistura } }, 'jeito')
                }
                className="min-h-11 rounded-campo border border-campo bg-superficie px-3"
              >
                {Object.entries(MISTURAS).map(([id, nome]) => (
                  <option key={id} value={id}>
                    {nome}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      <ul className="grid grid-cols-3 gap-2">
        {(Object.keys(ESTILOS_ARTE) as EstiloArte[]).map((id) => (
          <li key={id}>
            <button
              type="button"
              aria-pressed={arte?.estilo === id}
              onClick={() => usar(id)}
              className="flex h-full w-full flex-col items-center rounded-painel bg-fundo p-1.5 text-center text-14 ring-texto hover:ring-1 aria-pressed:ring-2"
            >
              <img
                src={`/artes/${id}.png`}
                alt=""
                loading="lazy"
                className="aspect-square w-full object-contain"
              />
              {ESTILOS_ARTE[id]}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Cria vasos novos sozinho. Cada um pode virar outros seis, quantas vezes a pessoa quiser. */
export function Inventar({ cores, area }: { cores: CorDisponivel[]; area: AreaUtil }) {
  const { vaso, trocar } = useEditor();
  const { estetica, rodadas, fazendo, erro } = useIdeias();
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
      useIdeias.setState({ fazendo: false });
    };
  }, []);
  const atual = rodadas.at(-1);

  const rodar = async (titulo: string, mae: Invencao | null) => {
    const antes = mae ? rodadas : [];
    const ideias: Ideia[] = [];
    const mostrar = () =>
      useIdeias.setState({ rodadas: [...antes, { titulo, ideias: [...ideias] }], erro: '' });
    useIdeias.setState({ fazendo: true });
    mostrar();
    const semente = sortear();
    try {
      for (let i = 0; i < QUANTAS && vivo.current; i++) {
        const ideia = await inventarVaso({
          estetica,
          mae,
          semente: semente + i,
          area,
          cores,
          vez: i,
        });
        if (ideia) ideias.push(ideia);
        mostrar();
      }
    } catch {
      useIdeias.setState({ erro: 'Não consegui inventar agora. Tente de novo.' });
    }
    useIdeias.setState({ fazendo: false });
  };
  const usar = (i: Ideia) => {
    const novo = { ...i.vaso, nome: vaso.nome.texto ? vaso.nome : i.vaso.nome };
    trocar({ ...novo, logo: vaso.logo, fotos: vaso.fotos, ambiente: vaso.ambiente });
    if (i.cor) useEditor.setState({ cor: i.cor });
  };

  return (
    <>
      <p className="text-14 text-suave">
        Escolha um estilo e o ateliê inventa vasos que não existem. Só aparecem os que passam na
        conferência de impressão.
      </p>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Estilo</legend>
        {[null, ...(Object.keys(ESTETICAS) as NomeEstetica[])].map((e) => (
          <button
            key={e ?? 'surpresa'}
            type="button"
            aria-pressed={estetica === e}
            title={e ? ESTETICAS[e].ajuda : undefined}
            onClick={() => useIdeias.setState({ estetica: e })}
            className="min-h-11 rounded-full border border-campo bg-superficie px-4 aria-pressed:border-texto aria-pressed:bg-texto aria-pressed:text-superficie"
          >
            {e ? ESTETICAS[e].nome : 'Surpresa'}
          </button>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Botao
          tipo="principal"
          className="flex-1"
          disabled={fazendo}
          onClick={() => rodar(estetica ? ESTETICAS[estetica].nome : 'Surpresa', null)}
        >
          {fazendo ? 'Inventando…' : 'Inventar 6 vasos'}
        </Botao>
        <Botao
          className="flex-1"
          disabled={fazendo}
          onClick={() => rodar('Seu vaso', { vaso, nome: 'Seu vaso', mudanca: '', cores: [] })}
        >
          Variar o meu vaso
        </Botao>
      </div>
      {erro && <Aviso tipo="reprovado">{erro}</Aviso>}
      {rodadas.length > 1 && (
        <nav
          aria-label="Caminho das ideias"
          className="flex flex-wrap items-center gap-x-1 text-14"
        >
          {rodadas.map((r, n) => (
            <button
              // biome-ignore lint/suspicious/noArrayIndexKey: a posição é o próprio caminho
              key={n}
              type="button"
              disabled={fazendo || n === rodadas.length - 1}
              onClick={() => useIdeias.setState({ rodadas: rodadas.slice(0, n + 1) })}
              className="min-h-11 px-1 underline underline-offset-4 disabled:font-semibold disabled:no-underline"
            >
              {n > 0 && '› '}
              {r.titulo}
            </button>
          ))}
        </nav>
      )}
      {atual && (
        <ul className="grid grid-cols-2 gap-3" aria-busy={fazendo}>
          {atual.ideias.map((i) => (
            <li key={i.imagem} className="flex flex-col rounded-painel bg-fundo p-2">
              <button
                type="button"
                aria-label={`Usar ${i.nome}`}
                aria-pressed={JSON.stringify(i.vaso.arte) === JSON.stringify(vaso.arte)}
                onClick={() => usar(i)}
                className="flex flex-1 flex-col rounded-campo text-left ring-texto hover:ring-1 aria-pressed:ring-2"
              >
                <img src={i.imagem} alt="" className="aspect-square w-full object-contain" />
                <span className="px-1 font-semibold">{i.nome}</span>
              </button>
              <Botao tipo="simples" disabled={fazendo} onClick={() => rodar(i.nome, i)}>
                Ramificar
              </Botao>
            </li>
          ))}
          {fazendo &&
            Array.from({ length: Math.max(0, QUANTAS - atual.ideias.length) }, (_, n) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: lugares vazios iguais
                key={n}
                className="grid aspect-[4/5] animate-pulse place-items-center rounded-painel bg-fundo text-14 text-suave"
              >
                {n === 0 ? 'Desenhando…' : ''}
              </li>
            ))}
        </ul>
      )}
      <AjustarDesenho />
    </>
  );
}
