import {
  comLogo,
  ESPIRITUAIS,
  esquemaFoto,
  LIMITE_FOTOS,
  MODELOS,
  MOLDURAS,
  type Moldura,
  PAIXOES,
  PECAS,
  type Peca,
  SIGNOS,
  SIMBOLOS,
} from '@atelie/contratos';
import { contornoDaPeca } from '@atelie/nucleo';
import {
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import { create } from 'zustand';
import { Aviso, Botao } from '../componentes/basicos.tsx';
import { useEditor } from './estado.ts';
import { inverterTons, lerFoto } from './foto.ts';
import {
  type CampoItem,
  comPeca,
  duplicarItem,
  type Item,
  type Lugar,
  listarItens,
  mudarItem,
  podeDuplicar,
  repetirItem,
  tirarItem,
} from './itens.ts';

/** O que a cena 3D oferece para o resto da tela. */
export interface Palco {
  /** Ponto do vaso debaixo do cursor, ou nulo fora dele. */
  tocar: (x: number, y: number) => Lugar | null;
  /** Lado do vaso virado para quem olha. */
  frente: () => number;
}
export type RefPalco = RefObject<Palco | null>;

const BORDA: Partial<Record<Peca, string>> = {
  orelha_pontuda: 'M4 21L12 2L20 21Z',
  orelha_redonda: 'M3 21V12A9 9 0 0 1 21 12V21Z',
  orelha_longa: 'M8 22C5 12 7 2 12 2S19 12 16 22Z',
  galhada: 'M11 22V12L5 7V3H7V6L11 9V2H13V11L18 6V3H20V7L13 14V22Z',
  aureola: 'M12 3A9 8 0 1 0 12 19A9 8 0 1 0 12 3Z',
  alca: 'M4 3L8 3L17 12L8 21L4 21L4 17L11 12L4 7Z',
  bico: 'M3 21V11L18 3H21V5L12 21Z',
  faixa: 'M1 9H23V15H1Z',
  faixa_fofa:
    'M1 12Q3 7 6 9Q9 6 12 9Q15 6 18 9Q21 7 23 12Q21 17 18 15Q15 18 12 15Q9 18 6 15Q3 17 1 12Z',
};
function DesenhoPeca({ peca }: { peca: Peca }) {
  const pontos = contornoDaPeca(peca);
  const d =
    BORDA[peca] ??
    `M${pontos.map(([x, y]) => `${(12 + x * 20).toFixed(1)} ${(12 - y * 20).toFixed(1)}`).join('L')}Z`;
  return (
    <svg viewBox="0 0 24 24" className="aspect-square w-full p-2" aria-hidden="true">
      <path d={d} fill="var(--color-texto)" />
    </svg>
  );
}

const FORMAS = [
  'coracao',
  'estrela',
  'folha',
  'gota',
  'circulo',
  'bola',
  'triangulo',
  'retangulo',
  'arco',
  'laco',
  'faixa',
  'faixa_fofa',
  'alca',
  'bico',
] as const satisfies Peca[];
const TOPO = [
  'orelha_pontuda',
  'orelha_redonda',
  'orelha_longa',
  'galhada',
  'aureola',
] as const satisfies Peca[];
const CARINHAS = MODELOS.filter((m) => m.categoria === 'bichos' && m.vaso.corpo === 'nenhum');

const GRUPOS = {
  simbolos: 'Símbolos',
  signos: 'Signos',
  paixoes: 'Paixões',
  formas: 'Formas',
  carinhas: 'Carinhas',
  topo: 'Orelhas e coroa',
  fotos: 'Fotos',
} as const;
type Grupo = keyof typeof GRUPOS;

/** Cartão que se arrasta com o mouse ou se toca para colocar na frente. */
function Peca3D({
  nome,
  desenho,
  colocar,
  palco,
}: {
  nome: string;
  desenho: ReactNode;
  colocar: (l: Lugar) => void;
  palco: RefPalco;
}) {
  const [onde, setOnde] = useState<{ x: number; y: number; dentro: boolean } | null>(null);
  const arrastou = useRef(false);
  const comecar = (e: PointerEvent) => {
    arrastou.current = false;
    // No toque, arrastar aqui rola a lista. A figura entra com um toque e se move no vaso.
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const [x0, y0] = [e.clientX, e.clientY];
    const mover = (m: globalThis.PointerEvent) => {
      if (!arrastou.current && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
      arrastou.current = true;
      const dentro = !!palco.current?.tocar(m.clientX, m.clientY);
      setOnde({ x: m.clientX, y: m.clientY, dentro });
    };
    const soltar = (m: globalThis.PointerEvent) => {
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', soltar);
      removeEventListener('pointercancel', soltar);
      setOnde(null);
      const alvo = arrastou.current && palco.current?.tocar(m.clientX, m.clientY);
      if (alvo && m.type === 'pointerup') colocar(alvo);
    };
    addEventListener('pointermove', mover);
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', soltar);
  };
  return (
    <>
      <button
        type="button"
        onPointerDown={comecar}
        onDragStart={(e) => e.preventDefault()}
        onClick={() => {
          if (arrastou.current) return;
          colocar({ angulo: palco.current?.frente() ?? 0, altura: 52 });
        }}
        className="flex h-full w-full cursor-grab select-none flex-col items-center rounded-painel bg-fundo p-1.5 text-center text-14 ring-texto transition-shadow hover:ring-1 active:cursor-grabbing"
      >
        {desenho}
        {nome}
      </button>
      {onde && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed z-50 size-24 -translate-1/2 rounded-painel bg-superficie/80 shadow-flutua ${onde.dentro ? 'ring-3 ring-acao' : ''}`}
          style={{ left: onde.x, top: onde.y }}
        >
          {desenho}
        </div>
      )}
    </>
  );
}

const ROTULOS: Record<Exclude<CampoItem, 'par'>, string> = {
  tamanho: 'Tamanho',
  proporcao: 'Esticar',
  girar: 'Girar',
  relevo: 'Quanto salta',
  angulo: 'Em volta do vaso',
  altura: 'Para cima e para baixo',
};

export function useFotos(palco: RefPalco) {
  const [erro, setErro] = useState('');
  const colocar = async (arquivo: Blob, lugar?: Lugar | null) => {
    setErro('');
    const { vaso, trocar } = useEditor.getState();
    if (vaso.fotos.length >= LIMITE_FOTOS)
      return setErro(`Cabem até ${LIMITE_FOTOS} fotos. Tire uma antes.`);
    try {
      const onde = lugar ?? { angulo: palco.current?.frente() ?? 0, altura: 50 };
      const foto = esquemaFoto.parse({
        ...(await lerFoto(arquivo)),
        angulo: Math.round(onde.angulo),
        altura: Math.round(onde.altura),
      });
      trocar({ ...vaso, torcaoGraus: 0, fotos: [...vaso.fotos, foto] });
      useEstudio.setState({ escolhido: `foto:${vaso.fotos.length}` });
    } catch {
      setErro('Não consegui abrir essa foto. Tente um arquivo JPG ou PNG.');
    }
  };
  return { erro, colocar };
}

export const useEstudio = create<{ escolhido: string | null }>(() => ({ escolhido: null }));

/** Ajustes do item escolhido, que também servem para quem usa só o teclado. */
function Ajustes({ item }: { item: Item }) {
  const { vaso, mudar, trocar } = useEditor();
  const foto = item.id.startsWith('foto') ? vaso.fotos[Number(item.id.split(':')[1])] : undefined;
  const mudarFoto = (parte: object) =>
    trocar({ ...vaso, fotos: vaso.fotos.map((f) => (f === foto ? { ...f, ...parte } : f)) });
  return (
    <div className="flex flex-col gap-2 rounded-painel bg-fundo p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-18">{item.nome}</h3>
        <Botao tipo="simples" onClick={() => useEstudio.setState({ escolhido: null })}>
          Pronto
        </Botao>
      </div>
      {(Object.keys(ROTULOS) as (keyof typeof ROTULOS)[]).map((c) => {
        const faixa = item.faixas[c];
        const valor = item[c];
        if (!faixa || valor === undefined) return null;
        const [min, max] = faixa;
        const parte = ((Math.min(max, Math.max(min, valor)) - min) / (max - min)) * 100;
        return (
          <label key={c} className="block">
            {ROTULOS[c]}
            <input
              type="range"
              min={min}
              max={max}
              step={c === 'proporcao' || c === 'relevo' ? 0.1 : 1}
              value={valor}
              onChange={(e) =>
                mudar(mudarItem(vaso, item.id, { [c]: Number(e.target.value) }), `${item.id}.${c}`)
              }
              className="deslizante w-full"
              style={{ '--parte': `${parte}%` } as React.CSSProperties}
            />
          </label>
        );
      })}
      {foto && (
        <>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-1">Moldura</legend>
            {(Object.keys(MOLDURAS) as Moldura[]).map((m) => (
              <Botao
                key={m}
                aria-pressed={foto.moldura === m}
                onClick={() => mudarFoto({ moldura: m })}
                className="aria-pressed:border-texto aria-pressed:ring-2 aria-pressed:ring-texto"
              >
                {MOLDURAS[m]}
              </Botao>
            ))}
          </fieldset>
          <Botao onClick={() => mudarFoto({ tons: inverterTons(foto.tons) })}>
            Trocar o que fica alto
          </Botao>
        </>
      )}
      {item.par !== undefined && item.angulo !== 0 && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="size-6 accent-texto"
            checked={item.par}
            onChange={(e) =>
              trocar({ ...vaso, ...mudarItem(vaso, item.id, { par: e.target.checked }) })
            }
          />
          Repetir do outro lado
        </label>
      )}
      {item.faixas.angulo && item.id.startsWith('enfeite') && (
        <div className="flex flex-wrap items-center gap-2">
          <span>Repetir em volta</span>
          {[3, 5, 8].map((n) => (
            <Botao key={n} onClick={() => trocar(repetirItem(vaso, item.id, n))}>
              {n}
            </Botao>
          ))}
        </div>
      )}
    </div>
  );
}

export function Estudio({ palco }: { palco: RefPalco }) {
  const { vaso, trocar } = useEditor();
  const { escolhido } = useEstudio();
  const [grupo, setGrupo] = useState<Grupo>('simbolos');
  const { erro, colocar: colocarFoto } = useFotos(palco);
  const campo = useRef<HTMLInputElement>(null);
  const itens = listarItens(vaso);
  const item = itens.find((i) => i.id === escolhido);
  const colocar = (peca: Peca) => (l: Lugar) => {
    const novo = comPeca(useEditor.getState().vaso, peca, l);
    trocar(novo);
    useEstudio.setState({ escolhido: `enfeite:${novo.enfeites.length - 1}` });
  };
  const cartoes = (pecas: readonly Peca[]) =>
    pecas.map((p) => (
      <li key={p}>
        <Peca3D
          nome={PECAS[p]}
          palco={palco}
          colocar={colocar(p)}
          desenho={
            p in SIMBOLOS ? (
              <img
                src={`/simbolos/${p}.svg`}
                alt=""
                loading="lazy"
                className="aspect-square w-full"
              />
            ) : (
              <DesenhoPeca peca={p} />
            )
          }
        />
      </li>
    ));
  return (
    <>
      <p className="text-14 text-suave">
        Arraste uma figura para o vaso, ou toque nela. Depois, arraste no próprio vaso para mudar de
        lugar. As bolinhas em volta mudam a altura e a largura.
      </p>
      {item && <Ajustes item={item} />}
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">Tipo de figura</legend>
        {(Object.keys(GRUPOS) as Grupo[]).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={g === grupo}
            onClick={() => setGrupo(g)}
            className="min-h-11 rounded-full border border-campo bg-superficie px-4 aria-pressed:border-texto aria-pressed:bg-texto aria-pressed:text-superficie"
          >
            {GRUPOS[g]}
          </button>
        ))}
      </fieldset>
      {grupo === 'fotos' ? (
        <div className="flex flex-col gap-3">
          <input
            ref={campo}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label="Escolher foto"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const arquivo = e.target.files?.[0];
              e.target.value = '';
              if (arquivo) colocarFoto(arquivo);
            }}
          />
          <Botao onClick={() => campo.current?.click()}>Escolher foto</Botao>
          <p className="text-14 text-suave">
            A foto vira um relevo: o claro fica alto e o escuro fica fundo. Rosto de perto, com
            fundo liso, funciona melhor. Também dá para soltar o arquivo em cima do vaso. Use fotos
            suas.
          </p>
          {erro && <Aviso tipo="reprovado">{erro}</Aviso>}
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 min-[900px]:grid-cols-3">
          {grupo === 'simbolos' && cartoes(Object.keys(ESPIRITUAIS) as Peca[])}
          {grupo === 'signos' && cartoes(Object.keys(SIGNOS) as Peca[])}
          {grupo === 'paixoes' && cartoes(Object.keys(PAIXOES) as Peca[])}
          {grupo === 'formas' && cartoes(FORMAS)}
          {grupo === 'topo' && cartoes(TOPO)}
          {grupo === 'carinhas' &&
            CARINHAS.map((m) => (
              <li key={m.id}>
                <Peca3D
                  nome={m.nome}
                  palco={palco}
                  colocar={() => trocar({ ...vaso, enfeites: m.vaso.enfeites })}
                  desenho={
                    <img
                      src={`/modelos/${m.id}.png`}
                      alt=""
                      loading="lazy"
                      className="aspect-square w-full object-contain"
                    />
                  }
                />
              </li>
            ))}
        </ul>
      )}
      {itens.length > 0 && (
        <section className="flex flex-col gap-1 border-t border-linha pt-3">
          <h3 className="text-18">No vaso agora</h3>
          <ul>
            {itens.map((i) => (
              <li key={i.id} className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={i.id === escolhido}
                  onClick={() => useEstudio.setState({ escolhido: i.id })}
                  className="min-h-11 flex-1 truncate rounded-campo px-2 text-left hover:bg-fundo aria-pressed:bg-fundo aria-pressed:font-semibold"
                >
                  {i.nome}
                </button>
                <Botao
                  tipo="simples"
                  aria-label={`Tirar ${i.nome}`}
                  onClick={() => {
                    useEstudio.setState({ escolhido: null });
                    trocar(tirarItem(vaso, i.id));
                  }}
                >
                  Tirar
                </Botao>
              </li>
            ))}
          </ul>
          <Botao
            onClick={() => {
              useEstudio.setState({ escolhido: null });
              trocar(comLogo({ ...vaso, enfeites: [], fotos: [] }, null));
            }}
          >
            Tirar tudo do vaso
          </Botao>
        </section>
      )}
    </>
  );
}

/** Botões rápidos em cima do vaso, para o item escolhido. */
export function BarraItem() {
  const { vaso, mudar, trocar } = useEditor();
  const { escolhido } = useEstudio();
  const item = listarItens(vaso).find((i) => i.id === escolhido);
  useEffect(() => {
    if (!item) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') useEstudio.setState({ escolhido: null });
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      useEstudio.setState({ escolhido: null });
      trocar(tirarItem(vaso, item.id));
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [item, vaso, trocar]);
  if (!item) return null;
  const [min, max] = item.faixas.tamanho ?? [5, 100];
  const crescer = (f: number) =>
    mudar(
      mudarItem(vaso, item.id, {
        tamanho: Math.round(Math.min(max, Math.max(min, item.tamanho * f))),
      }),
      `${item.id}.tamanho`,
    );
  const { girar } = item;
  return (
    <div
      role="toolbar"
      aria-label={`Ajustar ${item.nome}`}
      className="absolute top-2 right-2 flex flex-wrap justify-end rounded-painel bg-superficie p-1 shadow-flutua max-sm:left-2 max-sm:justify-between max-sm:*:px-1.5 sm:top-4 sm:right-6 sm:flex-col sm:gap-1"
    >
      <Botao tipo="simples" onClick={() => crescer(1.15)} disabled={item.tamanho >= max}>
        Maior
      </Botao>
      <Botao tipo="simples" onClick={() => crescer(1 / 1.15)} disabled={item.tamanho <= min}>
        Menor
      </Botao>
      {item.faixas.girar && girar !== undefined && (
        <Botao
          tipo="simples"
          onClick={() =>
            mudar(
              mudarItem(vaso, item.id, { girar: girar - 15 < -180 ? girar + 345 : girar - 15 }),
              `${item.id}.girar`,
            )
          }
        >
          Girar
        </Botao>
      )}
      {podeDuplicar(vaso, item.id) && (
        <Botao tipo="simples" onClick={() => trocar(duplicarItem(vaso, item.id))}>
          Copiar
        </Botao>
      )}
      <Botao
        tipo="simples"
        onClick={() => {
          useEstudio.setState({ escolhido: null });
          trocar(tirarItem(vaso, item.id));
        }}
      >
        Tirar
      </Botao>
    </div>
  );
}
