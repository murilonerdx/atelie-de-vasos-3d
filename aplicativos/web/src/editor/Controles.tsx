import {
  aplicarModelo,
  CORPOS,
  type CorDisponivel,
  comNome,
  ehCachepo,
  FAIXAS,
  FORMAS,
  FORMATOS,
  type Forma,
  type Formato,
  LETRAS,
  LIMITE_NOME,
  type Material,
  modeloDe,
  PAREDE_FORMA_LIVRE_MM,
  SILHUETAS,
  type Silhueta,
  type TIPOS_TEXTURA,
  type Vaso,
} from '@atelie/contratos';
import { contorno, TAU } from '@atelie/nucleo';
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

/** Bolinha de cor: duas cores, metal e mármore aparecem como são. */
export const amostraDaCor = ({ hex, hex2, acabamento }: CorDisponivel) => {
  if (hex2) return `linear-gradient(to top, ${hex}, ${hex2})`;
  if (acabamento === 'metalico')
    return `linear-gradient(135deg, ${hex} 25%, color-mix(in srgb, ${hex}, white 65%) 50%, ${hex} 75%)`;
  if (acabamento === 'marmore')
    return `repeating-linear-gradient(125deg, ${hex} 0 6px, #8b8d91 7px, ${hex} 8px 11px)`;
  return hex;
};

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

/** Contorno visto de cima, tirado do mesmo cálculo que desenha o vaso. */
const desenhoDoFormato = (formato: Formato) =>
  `M${Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * TAU;
    const r = 10.5 * contorno({ formato } as Vaso, a);
    return `${(12 + r * Math.cos(a)).toFixed(1)} ${(12 - r * Math.sin(a)).toFixed(1)}`;
  }).join('L')}Z`;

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
              legenda="Estilo da letra"
              valor={v.nome.letra}
              aoMudar={(letra) =>
                mudar({ nome: { ...v.nome, letra: letra as Vaso['nome']['letra'] } }, 'nome.letra')
              }
              opcoes={Object.entries(LETRAS).map(([valor, nome]) => ({ valor, nome }))}
            />
          )}
          {v.nome.texto.trim() !== '' && (
            <Escolha
              legenda="Tamanho das letras"
              valor={String(v.nome.tamanho)}
              aoMudar={(t) => mudar({ nome: { ...v.nome, tamanho: Number(t) } }, 'nome.tamanho')}
              opcoes={[
                { valor: '28', nome: 'Normal' },
                { valor: '40', nome: 'Grande' },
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
                  style={{ background: amostraDaCor(c) }}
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
          {v.corpo === 'nenhum' && (
            <Escolha
              legenda="Jeito do vaso"
              valor={v.forma.tipo}
              aoMudar={(tipo) =>
                mudar(
                  {
                    forma: { ...v.forma, tipo },
                    ...(tipo !== 'certinha' && {
                      paredeMm: Math.max(v.paredeMm, PAREDE_FORMA_LIVRE_MM),
                    }),
                  },
                  'forma',
                )
              }
              opcoes={(Object.keys(FORMAS) as Forma[]).map((x) => ({ valor: x, nome: FORMAS[x] }))}
            />
          )}
          {v.corpo === 'nenhum' && v.forma.tipo !== 'certinha' && (
            <>
              <Deslizante
                campo="forma.forca"
                valor={v.forma.forca}
                unidade="×"
                passo={0.1}
                aoMudar={(forca) => mudar({ forma: { ...v.forma, forca } }, 'forca')}
              />
              <Botao
                onClick={() =>
                  mudar(
                    { forma: { ...v.forma, sorteio: (v.forma.sorteio + 1) % 10_000 } },
                    'sorteio',
                  )
                }
              >
                Outro parecido
              </Botao>
            </>
          )}
          <Escolha
            legenda="Corpo visto de lado"
            valor={v.silhueta}
            aoMudar={(silhueta) => mudar({ silhueta }, 'silhueta')}
            opcoes={(Object.keys(SILHUETAS) as Silhueta[]).map((x) => ({
              valor: x,
              nome: SILHUETAS[x],
            }))}
          />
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
                    d={desenhoDoFormato(f)}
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
