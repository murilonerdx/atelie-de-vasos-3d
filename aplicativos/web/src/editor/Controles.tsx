import {
  aplicarModelo,
  CORPOS,
  type CorDisponivel,
  comNome,
  comSimbolo,
  ehCachepo,
  FAIXAS,
  FORMATOS,
  LIMITE_NOME,
  type Material,
  modeloDe,
  SIMBOLOS,
  type Simbolo,
  simboloDe,
  type TIPOS_TEXTURA,
  type Vaso,
} from '@atelie/contratos';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { Botao, CampoTexto } from '../componentes/basicos.tsx';
import { useFiltroModelos } from '../componentes/modelos.tsx';
import type { Visao } from './CenaVaso.tsx';
import { EnviarLogo } from './EnviarLogo.tsx';
import { useEditor } from './estado.ts';

const virgula = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

function Deslizante({
  campo,
  rotulo,
  valor,
  unidade = 'mm',
  passo = 1,
  ajuda,
  aoMudar,
}: {
  campo: keyof typeof FAIXAS;
  rotulo?: string;
  valor: number;
  unidade?: string;
  passo?: number;
  ajuda?: string;
  aoMudar: (v: number) => void;
}) {
  const { min, max, nome } = FAIXAS[campo];
  const id = useId();
  const [texto, setTexto] = useState(virgula(valor));
  useEffect(() => setTexto(virgula(valor)), [valor]);
  const confirmar = () => {
    if (texto === virgula(valor)) return; // passar pelo campo não muda nada
    const n = Number(texto.replace(',', '.'));
    if (texto.trim() === '' || !Number.isFinite(n)) return setTexto(virgula(valor));
    const limitado = Math.min(max, Math.max(min, Math.round(n * 10) / 10));
    const limpo = Math.round(limitado * 10) / 10;
    setTexto(virgula(limpo));
    if (limpo !== valor) aoMudar(limpo);
  };
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id}>{rotulo ?? nome}</label>
        <span className="flex items-center gap-1">
          <input
            aria-label={`${rotulo ?? nome}, digitar o valor`}
            inputMode="decimal"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={confirmar}
            onKeyDown={(e) => e.key === 'Enter' && confirmar()}
            className="h-11 w-16 rounded-campo border border-campo bg-superficie px-2 text-right"
          />
          <span className="w-7 text-14 text-suave">{unidade}</span>
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={passo}
        value={valor}
        aria-valuetext={`${virgula(valor)} ${unidade}`}
        onChange={(e) => aoMudar(Number(e.target.value))}
        className="deslizante w-full"
        style={{ '--parte': `${((valor - min) / (max - min)) * 100}%` } as React.CSSProperties}
      />
      {ajuda && <p className="text-14 text-suave">{ajuda}</p>}
    </div>
  );
}

function Escolha<T extends string>({
  legenda,
  opcoes,
  valor,
  aoMudar,
}: {
  legenda: string;
  opcoes: { valor: T; nome: string; ajuda?: string; amostra?: ReactNode }[];
  valor: T | '';
  aoMudar: (v: T) => void;
}) {
  const nome = useId();
  return (
    <fieldset>
      <legend className="mb-2">{legenda}</legend>
      <div className="grid grid-cols-2 gap-2">
        {opcoes.map((o) => (
          <label
            key={o.valor}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-campo border border-campo bg-superficie px-3 py-2 has-checked:border-texto has-checked:ring-2 has-checked:ring-texto has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-texto"
          >
            <input
              type="radio"
              name={nome}
              checked={o.valor === valor}
              onChange={() => aoMudar(o.valor)}
              className="sr-only"
            />
            {o.amostra}
            <span>
              {o.nome}
              {o.ajuda && <span className="block text-14 text-suave">{o.ajuda}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Interruptor({
  rotulo,
  ligado,
  aoMudar,
}: {
  rotulo: string;
  ligado: boolean;
  aoMudar: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        checked={ligado}
        onChange={(e) => aoMudar(e.target.checked)}
        className="size-6 accent-texto"
      />
      {rotulo}
    </label>
  );
}

const DESENHO_TEXTURA: Record<(typeof TIPOS_TEXTURA)[number], string> = {
  lisa: 'M3 4H29V20H3Z',
  ondas: 'M3 20V8Q6 2 9.500 8T16 8T22.500 8T29 8V20Z',
  canelada: 'M3 20V5Q6 11 9.500 5Q13 11 16 5Q19 11 22.500 5Q26 11 29 5V20Z',
  facetas: 'M3 20V11L9 4H23L29 11V20Z',
};
const Amostra = ({ tipo }: { tipo: (typeof TIPOS_TEXTURA)[number] }) => (
  <svg width="32" height="24" viewBox="0 0 32 24" aria-hidden="true" className="shrink-0">
    <path
      d={DESENHO_TEXTURA[tipo]}
      fill="var(--color-linha)"
      stroke="var(--color-texto)"
      strokeWidth="1.500"
      strokeLinejoin="round"
    />
  </svg>
);

export const USO_MATERIAL: Record<Material, string> = {
  PETG: 'Para vaso com planta',
  PLA: 'Decorativo, lugar seco',
  ASA: 'Para sol e chuva',
};

export interface Secao {
  id: string;
  nome: string;
  conteudo: ReactNode;
  /** No celular, estas seções ficam juntas em "Detalhes". */
  detalhe?: true;
}

function Cartao({
  imagem,
  nome,
  ativo,
  aoEscolher,
}: {
  imagem: string;
  nome: string;
  ativo: boolean;
  aoEscolher: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={aoEscolher}
      className="flex h-full w-full flex-col items-center rounded-painel bg-fundo p-1.5 text-center text-14 ring-texto transition-shadow hover:ring-1 aria-pressed:ring-2"
    >
      <img src={imagem} alt="" loading="lazy" className="aspect-square w-full object-contain" />
      {nome}
    </button>
  );
}

function Galeria({ aoEscolher }: { aoEscolher: () => void }) {
  const { vaso, trocar } = useEditor();
  const atual = modeloDe(vaso);
  const { filtro, modelos } = useFiltroModelos(atual?.categoria);
  return (
    <>
      {filtro}
      <ul className="grid grid-cols-3 gap-2">
        {modelos.map((m) => (
          <li key={m.id}>
            <Cartao
              imagem={`/modelos/${m.id}.png`}
              nome={m.nome}
              ativo={m.id === atual?.id}
              aoEscolher={() => {
                trocar(aplicarModelo(m, vaso));
                aoEscolher();
              }}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Põe um símbolo em qualquer vaso. */
function Simbolos({ olhar }: { olhar: (v: Visao) => void }) {
  const { vaso, trocar } = useEditor();
  const atual = simboloDe(vaso);
  const escolher = (s: Simbolo | null) => {
    const novo = comSimbolo(vaso, s);
    trocar(novo);
    const onde = novo.enfeites.find((e) => e.peca === s)?.angulo;
    olhar(onde === 180 ? 'atras' : 'frente');
  };
  return (
    <>
      <p className="text-14 text-suave">
        O símbolo sai em relevo. Se o vaso já tem carinha, ele vai na parte de trás.
      </p>
      {atual && <Botao onClick={() => escolher(null)}>Tirar o símbolo</Botao>}
      <ul className="grid grid-cols-3 gap-2">
        {(Object.keys(SIMBOLOS) as Simbolo[]).map((s) => (
          <li key={s}>
            <Cartao
              imagem={`/simbolos/${s}.svg`}
              nome={SIMBOLOS[s]}
              ativo={s === atual}
              aoEscolher={() => escolher(s)}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

const DESENHO_FORMATO: Record<keyof typeof FORMATOS, string> = {
  redondo: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z',
  quadrado: 'M6 4H18Q20 4 20 6V18Q20 20 18 20H6Q4 20 4 18V6Q4 4 6 4Z',
  hexagonal: 'M7 3.500H17L22 12L17 20.500H7L2 12Z',
  flor: 'M12 3a4 4 0 0 1 4 4a4 4 0 0 1 4 6a4 4 0 0 1-4 5a4 4 0 0 1-8 0a4 4 0 0 1-4-5a4 4 0 0 1 4-6a4 4 0 0 1 4-4Z',
  estrela: 'M12 2L15 9L22 9.500L16.500 14L18.500 21L12 17L5.500 21L7.500 14L2 9.500L9 9Z',
  coracao: 'M12 21C5 15 2 12 2 8A5 5 0 0 1 12 6A5 5 0 0 1 22 8C22 12 19 15 12 21Z',
};

export function useSecoes(
  cores: CorDisponivel[],
  materiais: Material[],
  olhar: (v: Visao) => void,
): Secao[] {
  const { vaso: v, mudar, trocar, cor, material } = useEditor();
  const atras = v.nome.angulo === 180;
  const campo = (c: keyof Vaso) => (x: number) => mudar({ [c]: x } as Partial<Vaso>, c);
  const textura = (x: Partial<Vaso['textura']>, chave: string) =>
    mudar({ textura: { ...v.textura, ...x } }, chave);
  const furos = (x: Partial<Vaso['furos']>, chave: string) =>
    mudar({ furos: { ...v.furos, ...x } }, chave);
  return [
    { id: 'modelo', nome: 'Modelos', conteudo: <Galeria aoEscolher={() => olhar('livre')} /> },
    { id: 'simbolo', nome: 'Símbolos', conteudo: <Simbolos olhar={olhar} /> },
    {
      id: 'nome',
      nome: 'Nome e logo',
      conteudo: (
        <>
          <CampoTexto
            rotulo="Nome em relevo"
            value={v.nome.texto}
            maxLength={LIMITE_NOME}
            placeholder="Exemplo: Luna ♥"
            onFocus={() => olhar(atras ? 'atras' : 'frente')}
            aoMudar={(texto) => mudar(comNome(v, texto), 'nome.texto')}
          />
          {v.nome.texto.trim() !== '' && (
            <Escolha
              legenda="Tamanho das letras"
              valor={String(v.nome.tamanho)}
              aoMudar={(t) => mudar({ nome: { ...v.nome, tamanho: Number(t) } }, 'nome.tamanho')}
              opcoes={[
                { valor: '16', nome: 'Normal' },
                { valor: '26', nome: 'Grande' },
              ]}
            />
          )}
          <EnviarLogo aoMostrar={() => olhar(atras ? 'atras' : 'frente')} />
          {(v.nome.texto.trim() !== '' || v.logo) && (
            <Escolha
              legenda="Onde fica"
              valor={atras ? 'atras' : 'frente'}
              aoMudar={(onde) => {
                const angulo = onde === 'atras' ? 180 : 0;
                mudar(
                  { nome: { ...v.nome, angulo }, logo: v.logo && { ...v.logo, angulo } },
                  'nome.angulo',
                );
                olhar(onde as Visao);
              }}
              opcoes={[
                { valor: 'frente', nome: 'Na frente' },
                { valor: 'atras', nome: 'Atrás' },
              ]}
            />
          )}
          {v.enfeites.length > 0 && (
            <Botao onClick={() => trocar({ ...v, enfeites: [] })}>Tirar os enfeites do vaso</Botao>
          )}
        </>
      ),
    },
    {
      id: 'cor',
      nome: 'Cor e material',
      conteudo: (
        <>
          <Escolha
            legenda="Cor"
            valor={cor}
            aoMudar={(c) => useEditor.setState({ cor: c })}
            opcoes={cores.map((c) => ({
              valor: c.nome,
              nome: c.nome,
              amostra: (
                <span
                  className="size-6 shrink-0 rounded-full border border-campo"
                  style={{ background: c.hex }}
                />
              ),
            }))}
          />
          <Escolha
            legenda="Onde vai ficar"
            valor={v.ambiente}
            aoMudar={(ambiente) => mudar({ ambiente }, 'ambiente')}
            opcoes={[
              { valor: 'interno', nome: 'Dentro de casa' },
              { valor: 'externo', nome: 'Varanda ou jardim' },
            ]}
          />
          <Escolha
            legenda="Material"
            valor={material}
            aoMudar={(m) => useEditor.setState({ material: m })}
            opcoes={materiais.map((m) => ({ valor: m, nome: m, ajuda: USO_MATERIAL[m] }))}
          />
          {v.ambiente === 'externo' && material !== 'ASA' && (
            <p className="text-14 text-suave">
              {materiais.includes('ASA')
                ? 'Para sol forte, o ASA dura mais.'
                : 'Sol forte pode amarelar o vaso com o tempo. Prefira um lugar com sombra.'}
            </p>
          )}
          {material === 'PLA' && !ehCachepo(v) && (
            <p className="text-14 text-suave">
              O PLA enfraquece com água todo dia. Para planta de verdade, prefira o PETG.
            </p>
          )}
        </>
      ),
    },
    {
      id: 'tamanho',
      nome: 'Tamanho',
      conteudo: (
        <>
          <Deslizante campo="alturaMm" valor={v.alturaMm} aoMudar={campo('alturaMm')} />
          <Deslizante
            campo="diametroTopoMm"
            valor={v.diametroTopoMm}
            aoMudar={campo('diametroTopoMm')}
          />
          <Deslizante
            campo="diametroBaseMm"
            valor={v.diametroBaseMm}
            aoMudar={campo('diametroBaseMm')}
          />
        </>
      ),
    },
    {
      id: 'forma',
      nome: 'Forma',
      detalhe: true,
      conteudo: (
        <>
          <Escolha
            legenda="Corpo embaixo do vaso"
            valor={v.corpo}
            aoMudar={(corpo) => mudar({ corpo }, 'corpo')}
            opcoes={(Object.keys(CORPOS) as Vaso['corpo'][]).map((c) => ({
              valor: c,
              nome: CORPOS[c],
            }))}
          />
          <Escolha
            legenda="Visto de cima"
            valor={v.formato}
            aoMudar={(formato) => mudar({ formato }, 'formato')}
            opcoes={(Object.keys(FORMATOS) as Vaso['formato'][]).map((f) => ({
              valor: f,
              nome: FORMATOS[f],
              amostra: (
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d={DESENHO_FORMATO[f]}
                    fill="var(--color-linha)"
                    stroke="var(--color-texto)"
                    strokeWidth="1.500"
                    strokeLinejoin="round"
                  />
                </svg>
              ),
            }))}
          />
          <Deslizante
            campo="barrigaMm"
            valor={v.barrigaMm}
            aoMudar={campo('barrigaMm')}
            ajuda="Para a esquerda faz cintura. Para a direita deixa mais redondo."
          />
          <Deslizante
            campo="torcaoGraus"
            valor={v.torcaoGraus}
            unidade="°"
            passo={5}
            aoMudar={campo('torcaoGraus')}
            ajuda={
              v.textura.tipo === 'lisa' && v.formato === 'redondo'
                ? 'No vaso liso, a torção não aparece.'
                : ''
            }
          />
          <Deslizante campo="paredeMm" valor={v.paredeMm} passo={0.1} aoMudar={campo('paredeMm')} />
          <Deslizante campo="fundoMm" valor={v.fundoMm} passo={0.5} aoMudar={campo('fundoMm')} />
        </>
      ),
    },
    {
      id: 'textura',
      nome: 'Textura',
      detalhe: true,
      conteudo: (
        <>
          <Escolha
            legenda="Desenho do lado de fora"
            valor={v.textura.tipo}
            aoMudar={(tipo) => textura({ tipo }, 'textura.tipo')}
            opcoes={[
              { valor: 'lisa', nome: 'Lisa', amostra: <Amostra tipo="lisa" /> },
              { valor: 'ondas', nome: 'Ondas', amostra: <Amostra tipo="ondas" /> },
              { valor: 'canelada', nome: 'Canelada', amostra: <Amostra tipo="canelada" /> },
              { valor: 'facetas', nome: 'Facetas', amostra: <Amostra tipo="facetas" /> },
            ]}
          />
          {v.textura.tipo !== 'lisa' && (
            <Deslizante
              campo="textura.quantidade"
              rotulo={v.textura.tipo === 'facetas' ? 'Lados' : 'Repetições'}
              unidade=""
              valor={v.textura.quantidade}
              aoMudar={(quantidade) => textura({ quantidade }, 'textura.quantidade')}
            />
          )}
          {(v.textura.tipo === 'ondas' || v.textura.tipo === 'canelada') && (
            <Deslizante
              campo="textura.profundidadeMm"
              passo={0.1}
              valor={v.textura.profundidadeMm}
              aoMudar={(profundidadeMm) => textura({ profundidadeMm }, 'textura.profundidadeMm')}
            />
          )}
        </>
      ),
    },
    {
      id: 'furo',
      nome: 'Furo e pratinho',
      detalhe: true,
      conteudo: (
        <>
          <Deslizante
            campo="furos.quantidade"
            unidade=""
            valor={v.furos.quantidade}
            aoMudar={(quantidade) => furos({ quantidade }, 'furos.quantidade')}
            ajuda={
              ehCachepo(v)
                ? 'Sem furo é um cachepô: a planta fica em outro vaso com furo, dentro dele.'
                : ''
            }
          />
          {!ehCachepo(v) && (
            <Deslizante
              campo="furos.diametroMm"
              valor={v.furos.diametroMm}
              passo={0.5}
              aoMudar={(diametroMm) => furos({ diametroMm }, 'furos.diametroMm')}
            />
          )}
          {v.corpo === 'nenhum' ? (
            <Interruptor
              rotulo="Com pratinho"
              ligado={v.pratinho}
              aoMudar={(pratinho) => mudar({ pratinho }, 'pratinho')}
            />
          ) : (
            <p className="text-14 text-suave">
              A água atravessa o corpo e sai por trás, embaixo. Use um pires de louça para apoiar.
            </p>
          )}
        </>
      ),
    },
  ];
}
