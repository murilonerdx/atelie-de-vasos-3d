import {
  AREA_UTIL_PADRAO,
  type CorDisponivel,
  emReais,
  type ItemConferencia,
  PLANTAS,
  pesoGramas,
} from '@atelie/contratos';
import { ehCorrecao, type Medidas, tamanhoParaCaixa } from '@atelie/nucleo';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, mensagemDe, type VasoSalvo } from '../api.ts';
import {
  Aviso,
  Botao,
  CampoTexto,
  Icone,
  problemas,
  Selo,
  TITULO_RESULTADO,
} from '../componentes/basicos.tsx';
import { LimiteDeErro } from '../componentes/limite.tsx';
import { Cabecalho, useSessao } from '../componentes/moldura.tsx';
import type { Visao } from '../editor/CenaVaso.tsx';
import { useSecoes } from '../editor/Controles.tsx';
import { Descrever } from '../editor/Descrever.tsx';
import { BarraItem, Estudio, type Palco, useFotos } from '../editor/Estudio.tsx';
import { useEditor } from '../editor/estado.ts';
import { Inventar } from '../editor/Inventar.tsx';
import { corrigirVaso, criarFila, imagemDoVaso } from '../geometria/cliente.ts';
import type { Montagem } from '../geometria/trabalhador.ts';

const CenaVaso = lazy(() => import('../editor/CenaVaso.tsx'));

const temWebGL = () => {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
};

function useLargo() {
  const consulta = useMemo(() => matchMedia('(min-width: 900px)'), []);
  const [largo, setLargo] = useState(consulta.matches);
  useEffect(() => {
    const mudou = () => setLargo(consulta.matches);
    consulta.addEventListener('change', mudou);
    return () => consulta.removeEventListener('change', mudou);
  }, [consulta]);
  return largo;
}

function VistaSem3D({ hex, cortado }: { hex: string; cortado: boolean }) {
  const vaso = useEditor((s) => s.vaso);
  const [url, setUrl] = useState('');
  useEffect(() => {
    let vivo = true;
    const t = setTimeout(() => {
      imagemDoVaso(vaso, hex, 480, cortado)
        .then((u) => vivo && setUrl(u))
        .catch(() => {});
    }, 150);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [vaso, hex, cortado]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <div className="flex h-full flex-col items-center justify-center px-4 pt-14 pb-16 text-center sm:pb-20">
      {url && <img src={url} alt="Seu vaso visto de frente" className="min-h-0 flex-1" />}
      <p className="text-14 text-suave">
        Este aparelho não mostra 3D. A imagem acompanha as mudanças.
      </p>
    </div>
  );
}

function Problemas({
  itens,
  corrigindo,
  corrigir,
}: {
  itens: ItemConferencia[];
  corrigindo: boolean;
  corrigir: (i: ItemConferencia, id: string) => void;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {itens.map((i) => (
        <li key={i.verificacao}>
          <Aviso tipo={i.resultado}>
            <p>{i.mensagem}</p>
            {i.correcoes.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {i.correcoes.map((c) => (
                  <Botao key={c.id} disabled={corrigindo} onClick={() => corrigir(i, c.id)}>
                    {c.rotulo}
                  </Botao>
                ))}
              </div>
            )}
          </Aviso>
        </li>
      ))}
    </ul>
  );
}

const COR_RESERVA: CorDisponivel = { nome: '', hex: '#b9623f' };

/** Leva o tamanho do vaso pronto para a página de caixas. */
const enderecoDaCaixa = (medidas: Medidas) => {
  const { larguraMm, profundidadeMm, alturaMm } = tamanhoParaCaixa(medidas);
  return new URLSearchParams({
    l: String(larguraMm),
    p: String(profundidadeMm),
    a: String(alturaMm),
  });
};

export function Editor() {
  const { loja, dono } = useSessao();
  const e = useEditor();
  const ir = useNavigate();
  const largo = useLargo();
  const [webgl] = useState(temWebGL);
  const [montagem, setMontagem] = useState<Montagem | null>(null);
  const [montado, setMontado] = useState(e.vaso);
  const [falhou, setFalhou] = useState(false);
  const [visao, setVisao] = useState<{ nome: Visao; vez: number }>({ nome: 'livre', vez: 0 });
  const [cortado, setCortado] = useState(false);
  const [companhia, setCompanhia] = useState(true);
  const [planta, setPlanta] = useState<keyof typeof PLANTAS>('margaridas');
  const [busca] = useSearchParams();
  const [aba, setAba] = useState(busca.get('aba') ?? 'modelo');
  const palco = useRef<Palco>(null);
  const fotos = useFotos(palco);
  const [verProblemas, setVerProblemas] = useState(false);
  const [corrigindo, setCorrigindo] = useState(false);
  const [recado, setRecado] = useState('');
  const [preco, setPreco] = useState<number | null>(null);
  const [provisorio, setProvisorio] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  const area = loja?.areaUtil ?? AREA_UTIL_PADRAO;
  const cores = loja?.cores ?? [];
  const materiais = loja?.materiais ?? [];
  const cor: CorDisponivel = cores.find((c) => c.nome === e.cor) ?? cores[0] ?? COR_RESERVA;
  const hex = cor.hex;
  const material =
    e.material && materiais.includes(e.material)
      ? e.material
      : materiais.includes('PETG')
        ? 'PETG'
        : (materiais[0] ?? 'PETG');
  const olhar = (nome: Visao) => setVisao((v) => ({ nome, vez: v.vez + 1 }));
  const secoes = useSecoes(cores, materiais, olhar);
  const detalhes = secoes.filter((s) => s.detalhe);
  const abas = [
    ...secoes.slice(0, 1),
    { id: 'inventar', nome: 'Inventar', conteudo: <Inventar cores={cores} area={area} /> },
    { id: 'estudio', nome: 'Estúdio', conteudo: <Estudio palco={palco} /> },
    ...secoes.slice(1).filter((s) => !s.detalhe),
    {
      id: 'detalhes',
      nome: 'Detalhes',
      conteudo: detalhes.map((s) => (
        <section key={s.id} className="flex flex-col gap-3 border-b border-linha pb-4">
          <h2 className="text-18">{s.nome}</h2>
          {s.conteudo}
        </section>
      )),
    },
    { id: 'descrever', nome: 'Descrever', conteudo: <Descrever hex={hex} /> },
  ];

  useEffect(() => {
    document.title = `Criar vaso | ${loja?.nome ?? 'Ateliê de Vasos'}`;
    if (!loja) return;
    const s = useEditor.getState();
    const corExiste = loja.cores.some((c) => c.nome === s.cor);
    if (!corExiste && loja.cores[0]) useEditor.setState({ cor: loja.cores[0].nome });
    if (s.material !== material) useEditor.setState({ material });
  }, [loja, material]);

  // Enquanto a pessoa mexe, uma versão leve; quando para, a peça final.
  const fila = useMemo(
    () =>
      criarFila(
        (m, v) => {
          setFalhou(false);
          setMontado(v);
          // Sem peça para mostrar, mantém o último desenho e troca só o aviso.
          setMontagem((antes) =>
            m.vaso ? m : { ...m, vaso: antes?.vaso ?? null, pratinho: antes?.pratinho ?? null },
          );
        },
        () => setFalhou(true),
      ),
    [],
  );
  useEffect(() => {
    const pedido = { vaso: e.vaso, area, cortar: cortado };
    fila({ ...pedido, qualidade: 'previa' });
    const t = setTimeout(() => fila({ ...pedido, qualidade: 'final' }), 500);
    return () => clearTimeout(t);
  }, [e.vaso, area, cortado, fila]);

  useEffect(() => {
    let vivo = true;
    const t = setTimeout(async () => {
      try {
        const r = await api.enviar<{ precoCentavos: number | null; precoConferido?: boolean }>(
          dono ? '/painel/preco' : '/preco',
          { vaso: e.vaso, material },
        );
        if (!vivo) return;
        setPreco(r.precoCentavos);
        setProvisorio(r.precoConferido === false);
      } catch {
        if (vivo) setPreco(null);
      }
    }, 700);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [e.vaso, material, dono]);

  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (!(ev.ctrlKey || ev.metaKey) || ev.target instanceof HTMLTextAreaElement) return;
      const k = ev.key.toLowerCase();
      if (k !== 'z' && k !== 'y') return;
      ev.preventDefault();
      if (k === 'y' || ev.shiftKey) useEditor.getState().refazer();
      else useEditor.getState().desfazer();
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, []);

  const lista = montagem ? problemas(montagem.conferencia) : [];
  const resultado = montagem?.resultado;
  const medidas = montagem?.medidas;
  const gramas = medidas && pesoGramas(medidas.volumeVasoMm3 + medidas.volumePratinhoMm3, material);

  const corrigir = async (i: ItemConferencia, id: string) => {
    if (!ehCorrecao(id)) return;
    setCorrigindo(true);
    setRecado('');
    try {
      const r = await corrigirVaso(e.vaso, area, i.verificacao, id);
      e.trocar(r.vaso);
      if (!r.resolvido) setRecado('Melhorou, mas ainda não foi suficiente. Tente outro botão.');
    } catch (erro) {
      setRecado(mensagemDe(erro));
    }
    setCorrigindo(false);
  };
  const baixar = async () => {
    setBaixando(true);
    setRecado('');
    try {
      await api.baixar('/painel/pacote-avulso', {
        vaso: e.vaso,
        cor: e.cor,
        material,
        quantidade: 1,
      });
    } catch (erro) {
      setRecado(mensagemDe(erro));
    }
    setBaixando(false);
  };

  const botaoVisao = (nome: Visao, texto: string) => (
    <Botao
      onClick={() => olhar(nome)}
      aria-pressed={visao.nome === nome}
      className="aria-pressed:border-texto aria-pressed:ring-2 aria-pressed:ring-texto"
    >
      {texto}
    </Botao>
  );
  const controlesVista = (
    <>
      {webgl && (
        <>
          {botaoVisao('frente', 'Frente')}
          {botaoVisao('atras', 'Atrás')}
          {botaoVisao('cima', 'Cima')}
          {botaoVisao('fundo', 'Fundo')}
        </>
      )}
      <Botao
        aria-pressed={cortado}
        onClick={() => {
          setCortado(!cortado);
          if (!cortado) olhar('livre');
        }}
        className="aria-pressed:border-texto aria-pressed:ring-2 aria-pressed:ring-texto"
      >
        Cortar ao meio
      </Botao>
      {webgl && (
        <Botao
          aria-pressed={companhia}
          onClick={() => setCompanhia(!companhia)}
          className="aria-pressed:border-texto aria-pressed:ring-2 aria-pressed:ring-texto"
        >
          Planta e régua
        </Botao>
      )}
      {webgl && companhia && aba !== 'estudio' && (
        <select
          aria-label="Planta de exemplo"
          value={planta}
          onChange={(ev) => setPlanta(ev.target.value as keyof typeof PLANTAS)}
          className="min-h-11 rounded-campo border border-campo bg-superficie px-3"
        >
          {Object.entries(PLANTAS).map(([id, nome]) => (
            <option key={id} value={id}>
              {nome}
            </option>
          ))}
        </select>
      )}
    </>
  );
  const historico = (
    <div className="flex gap-2">
      <Botao onClick={e.desfazer} disabled={!e.passado.length} aria-label="Desfazer">
        <Icone nome="desfazer" />
        <span className="max-lg:hidden">Desfazer</span>
      </Botao>
      <Botao onClick={e.refazer} disabled={!e.futuro.length} aria-label="Refazer">
        <Icone nome="refazer" />
        <span className="max-lg:hidden">Refazer</span>
      </Botao>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col min-[900px]:h-dvh">
      <Cabecalho
        acoes={
          dono && (
            <div className="flex gap-2">
              <Botao onClick={() => dialogo.current?.showModal()}>Salvar</Botao>
              <Botao onClick={baixar} disabled={baixando || resultado === 'reprovado'}>
                {baixando ? 'Preparando…' : 'Baixar arquivos'}
              </Botao>
            </div>
          )
        }
      />
      <h1 className="sr-only">Criar vaso</h1>
      <div className="flex min-h-0 flex-1 flex-col min-[900px]:grid min-[900px]:grid-cols-[1fr_27rem]">
        <section
          aria-label="Seu vaso"
          onDragOver={(ev) => ev.preventDefault()}
          onDrop={(ev) => {
            ev.preventDefault();
            const arquivo = [...ev.dataTransfer.files].find((f) => f.type.startsWith('image/'));
            if (!arquivo) return;
            setAba('estudio');
            fotos.colocar(arquivo, palco.current?.tocar(ev.clientX, ev.clientY));
          }}
          className="relative h-[46dvh] min-h-64 shrink-0 bg-fundo max-[899px]:sticky max-[899px]:top-0 max-[899px]:z-10 min-[900px]:h-auto"
        >
          <p className="sr-only" aria-live="polite">
            {medidas &&
              `Vaso de ${Math.round(medidas.vaso.larguraMm)} por ${Math.round(medidas.vaso.alturaMm)} milímetros.`}
          </p>
          {falhou && !montagem ? (
            <div className="p-6">
              <Aviso tipo="reprovado">
                Não conseguimos desenhar aqui. Atualize a página ou use outro navegador.
              </Aviso>
            </div>
          ) : webgl ? (
            <LimiteDeErro reserva={<VistaSem3D hex={hex} cortado={cortado} />}>
              <Suspense fallback={null}>
                {montagem ? (
                  <CenaVaso
                    key={visao.vez}
                    montagem={montagem}
                    vaso={montado}
                    cor={cor}
                    visao={visao.nome}
                    cortado={cortado}
                    companhia={companhia && aba !== 'estudio'}
                    planta={planta}
                    editado={e.vaso}
                    estudio={aba === 'estudio'}
                    palco={palco}
                  />
                ) : (
                  <p role="status" className="grid h-full place-items-center text-18 text-suave">
                    Desenhando o vaso…
                  </p>
                )}
              </Suspense>
            </LimiteDeErro>
          ) : (
            <VistaSem3D hex={hex} cortado={cortado} />
          )}
          {medidas && (
            <p className="pointer-events-none absolute top-2 left-4 text-14 text-suave sm:left-6">
              {Math.round(medidas.vaso.larguraMm)} mm de largura
              <br />
              {Math.round(medidas.vaso.alturaMm)} mm de altura
              <br />
              <Link
                className="pointer-events-auto inline-flex min-h-11 items-center underline"
                to={`/caixa?${enderecoDaCaixa(medidas)}`}
              >
                Fazer caixa
              </Link>
            </p>
          )}
          {aba === 'estudio' && webgl && <BarraItem />}
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 p-2 sm:px-6 sm:py-4">
            {largo || !webgl ? (
              <div className="flex flex-wrap gap-2">{controlesVista}</div>
            ) : (
              <details className="relative">
                <summary className="flex min-h-11 list-none items-center rounded-campo border border-campo bg-superficie px-4">
                  Ver
                </summary>
                <div className="absolute bottom-13 left-0 z-20 flex w-48 flex-col gap-2 rounded-painel bg-superficie p-3 shadow-flutua">
                  {controlesVista}
                </div>
              </details>
            )}
            {historico}
          </div>
        </section>

        <section
          aria-label="Ajustes"
          className="flex flex-col gap-4 bg-superficie p-4 max-[899px]:flex-1 min-[900px]:overflow-y-auto min-[900px]:p-6"
        >
          <div
            role="tablist"
            aria-label="Ajustes do vaso"
            className="-mx-4 flex flex-wrap border-b border-linha px-2"
          >
            {abas.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                id={`aba-${s.id}`}
                aria-selected={aba === s.id}
                aria-controls="conteudo-aba"
                onClick={() => setAba(s.id)}
                className="min-h-11 border-b-3 border-transparent px-2.5 aria-selected:border-texto aria-selected:font-semibold"
              >
                {s.nome}
              </button>
            ))}
          </div>
          <div
            role="tabpanel"
            id="conteudo-aba"
            aria-labelledby={`aba-${aba}`}
            className="flex flex-col gap-3"
          >
            {abas.find((s) => s.id === aba)?.conteudo}
          </div>
        </section>
      </div>

      <footer className="sticky bottom-0 z-20 border-t border-linha bg-superficie">
        {(verProblemas || resultado === 'reprovado') && lista.length > 0 && (
          <div className="max-h-[38dvh] overflow-y-auto border-b border-linha p-4 sm:px-6">
            <Problemas itens={lista} corrigindo={corrigindo} corrigir={corrigir} />
          </div>
        )}
        {fotos.erro && (
          <div className="px-4 pt-3 sm:px-6">
            <Aviso tipo="reprovado">{fotos.erro}</Aviso>
          </div>
        )}
        {recado && (
          <div className="px-4 pt-3 sm:px-6">
            <Aviso>{recado}</Aviso>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2 sm:px-6">
          <div className="mr-auto min-h-6" aria-live="polite">
            {resultado ? (
              resultado === 'atencao' ? (
                <button
                  type="button"
                  className="min-h-11 underline underline-offset-4"
                  aria-expanded={verProblemas}
                  onClick={() => setVerProblemas(!verProblemas)}
                >
                  <Selo resultado={resultado}>{TITULO_RESULTADO[resultado]}</Selo>
                </button>
              ) : (
                <Selo resultado={resultado}>{TITULO_RESULTADO[resultado]}</Selo>
              )
            ) : (
              <span className="text-suave">Conferindo…</span>
            )}
          </div>
          {gramas && largo ? (
            <span className="text-suave">
              cerca de {Math.round(gramas)} g de {material}
            </span>
          ) : null}
          <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
            <span className="text-right">
              {preco ? (
                <strong className="font-titulo text-22 font-semibold">{emReais(preco)}</strong>
              ) : (
                <span className="text-suave">Preço a combinar</span>
              )}
              {provisorio && (
                <span className="block text-14 text-atencao">com valores de exemplo</span>
              )}
            </span>
            <Botao
              tipo="principal"
              disabled={!resultado || resultado === 'reprovado'}
              onClick={() => ir('/pedir')}
              className="min-w-28"
            >
              Pedir
            </Botao>
          </div>
        </div>
      </footer>
      <DialogoSalvar referencia={dialogo} reprovado={resultado === 'reprovado'} />
    </div>
  );
}

function DialogoSalvar({
  referencia,
  reprovado,
}: {
  referencia: React.RefObject<HTMLDialogElement | null>;
  reprovado: boolean;
}) {
  const { salvo, vaso, cor } = useEditor();
  const [nome, setNome] = useState(salvo?.nome ?? '');
  const [publicado, setPublicado] = useState(salvo?.publicado ?? false);
  const [erro, setErro] = useState('');
  useEffect(() => {
    setNome(salvo?.nome ?? '');
    setPublicado(salvo?.publicado ?? false);
  }, [salvo]);
  const salvar = async (copia: boolean) => {
    setErro('');
    const corpo = { nome, parametros: vaso, cor, publicado: publicado && !reprovado };
    try {
      const v =
        salvo && !copia
          ? await api.enviar<VasoSalvo>(`/painel/vasos/${salvo.id}`, corpo, 'PUT')
          : await api.enviar<VasoSalvo>('/painel/vasos', corpo);
      useEditor.setState({ salvo: { id: v.id, nome: v.nome, publicado: v.publicado } });
      referencia.current?.close();
    } catch (e) {
      setErro(mensagemDe(e));
    }
  };
  return (
    <dialog
      ref={referencia}
      aria-labelledby="titulo-salvar"
      className="m-auto w-[min(92vw,26rem)] rounded-painel bg-superficie p-6 text-texto shadow-flutua"
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          salvar(false);
        }}
      >
        <h2 id="titulo-salvar" className="text-22">
          Salvar vaso
        </h2>
        <CampoTexto rotulo="Nome do vaso" value={nome} aoMudar={setNome} maxLength={60} required />
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-6 accent-texto"
            checked={publicado && !reprovado}
            disabled={reprovado}
            onChange={(e) => setPublicado(e.target.checked)}
          />
          Mostrar na vitrine
        </label>
        {reprovado && (
          <p className="text-suave">Para ir à vitrine, o vaso precisa passar na conferência.</p>
        )}
        {erro && <Aviso tipo="reprovado">{erro}</Aviso>}
        <div className="flex flex-wrap justify-end gap-2">
          <Botao tipo="simples" onClick={() => referencia.current?.close()}>
            Voltar
          </Botao>
          {salvo && <Botao onClick={() => salvar(true)}>Salvar como novo</Botao>}
          <Botao tipo="principal" type="submit">
            Salvar
          </Botao>
        </div>
      </form>
    </dialog>
  );
}
