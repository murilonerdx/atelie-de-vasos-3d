import {
  aplicarModelo,
  emReais,
  esquemaNovoPedido,
  esquemaVaso,
  type Modelo,
  NOME_SITUACAO,
  type Situacao,
  temPratinho,
} from '@atelie/contratos';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  api,
  ErroApi,
  mensagemDe,
  type PedidoPublico,
  useBusca,
  type VasoVitrine,
} from '../api.ts';
import {
  Aviso,
  Botao,
  BotaoLink,
  Campo,
  CampoTexto,
  Carregando,
  Falha,
  Painel,
} from '../componentes/basicos.tsx';
import { useFiltroModelos } from '../componentes/modelos.tsx';
import { Pagina, useSessao } from '../componentes/moldura.tsx';
import { MiniaturaVaso } from '../editor/Descrever.tsx';
import { useEditor } from '../editor/estado.ts';

const linkWhatsapp = (numero: string, texto: string) =>
  `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
const mm = (n: number) => `${Math.round(n)} mm`;

export function Vitrine() {
  const { dados, erro, carregando, buscar } = useBusca<VasoVitrine[]>('/vitrine');
  const ir = useNavigate();
  const { filtro, modelos } = useFiltroModelos();
  const personalizar = (v: VasoVitrine) => {
    useEditor.getState().abrir({ vaso: v.vaso, cor: v.cor });
    ir('/criar');
  };
  const usarModelo = (m: Modelo) => {
    useEditor.getState().abrir({ vaso: aplicarModelo(m, esquemaVaso.parse({})) });
    ir('/criar');
  };
  return (
    <Pagina titulo="Um vaso do seu jeito" larga>
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="flex flex-col items-start gap-5">
          <p className="max-w-prose text-18">
            Escolha um modelo, coloque um nome, um símbolo ou a sua logo e veja o vaso em 3D na
            hora. Nós cuidamos da impressão e do acabamento.
          </p>
          <div className="flex flex-wrap gap-3">
            <BotaoLink para="/criar" tipo="principal">
              Criar meu vaso
            </BotaoLink>
            <BotaoLink para="/criar?aba=inventar">Inventar um vaso único</BotaoLink>
          </div>
        </div>
        <div aria-hidden="true" className="flex items-end justify-center">
          <img src="/modelos/buda-meditando.png" alt="" className="-mr-[8%] w-[34%]" />
          <img src="/modelos/gatinho-sentado.png" alt="" className="z-10 w-[46%]" />
          <img src="/modelos/mandala.png" alt="" className="-ml-[8%] w-[34%]" />
        </div>
      </div>
      <section className="flex flex-col gap-4">
        <h2 className="text-28">Comece por um modelo</h2>
        {filtro}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {modelos.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => usarModelo(m)}
                className="group flex h-full w-full flex-col items-center gap-1 rounded-painel bg-superficie p-3 font-semibold transition-shadow hover:shadow-flutua"
              >
                <img
                  src={`/modelos/${m.id}.png`}
                  alt=""
                  loading="lazy"
                  className="aspect-square w-full object-contain transition-transform group-hover:scale-105"
                />
                {m.nome}
              </button>
            </li>
          ))}
        </ul>
      </section>
      {carregando && <Carregando texto="Buscando os vasos…" />}
      {erro && <Falha mensagem={erro.message} tentar={buscar} />}
      {!!dados?.length && (
        <section className="flex flex-col gap-4">
          <h2 className="text-22">Prontos do ateliê</h2>
          <ul className="flex flex-col">
            {dados.map((v) => (
              <li
                key={v.id}
                className="grid grid-cols-[7rem_1fr] items-center gap-4 border-t border-linha py-4 sm:grid-cols-[12rem_1fr_auto] sm:gap-8"
              >
                <img
                  src={`/api/vitrine/${v.id}/imagem.png`}
                  alt={`Vaso ${v.nome}`}
                  loading="lazy"
                  className="aspect-[9/7] w-full rounded-campo object-cover"
                />
                <div>
                  <h3 className="text-22">{v.nome}</h3>
                  <p className="text-suave">
                    {mm(v.vaso.alturaMm)} de altura, {mm(v.vaso.diametroTopoMm)} de borda
                  </p>
                  <p>{v.precoCentavos ? emReais(v.precoCentavos) : 'Preço a combinar'}</p>
                </div>
                <Botao onClick={() => personalizar(v)} className="max-sm:col-span-2">
                  Personalizar
                </Botao>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Pagina>
  );
}

export function Pedir() {
  const { vaso, cor, material } = useEditor();
  const loja = useSessao((s) => s.loja);
  const ir = useNavigate();
  const [d, setD] = useState({ nome: '', whatsapp: '', endereco: '', observacoes: '' });
  const [entrega, setEntrega] = useState(false);
  const [quantidade, setQuantidade] = useState(1);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [falha, setFalha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [preco, setPreco] = useState<number | null>(null);
  const hex = loja?.cores.find((c) => c.nome === cor)?.hex ?? '#b9623f';
  const mudar = (campo: keyof typeof d) => (v: string) => {
    setD((a) => ({ ...a, [campo]: v }));
    setErros(({ [campo]: _, ...resto }) => resto);
  };
  useEffect(() => {
    api
      .enviar<{ precoCentavos: number | null }>('/preco', { vaso, material })
      .then((r) => setPreco(r.precoCentavos))
      .catch(() => setPreco(null));
  }, [vaso, material]);

  const enviar = async () => {
    const corpo = {
      ...d,
      endereco: entrega ? d.endereco : '',
      itens: [{ vaso, cor, material, quantidade }],
    };
    const r = esquemaNovoPedido.safeParse(corpo);
    const achados: Record<string, string> = {};
    if (!r.success)
      for (const i of r.error.issues) achados[i.path.map(String).at(-1) ?? ''] ??= i.message;
    if (entrega && !d.endereco.trim()) achados.endereco = 'Escreva o endereço da entrega';
    setErros(achados);
    setFalha('');
    if (Object.keys(achados).length) {
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    setEnviando(true);
    try {
      const { codigo } = await api.enviar<{ codigo: string }>('/pedidos', corpo);
      ir(`/acompanhar/${codigo}?novo=1`);
    } catch (e) {
      if (e instanceof ErroApi) setErros(e.campos);
      setFalha(mensagemDe(e));
      setEnviando(false);
    }
  };
  if (!cor || !material)
    return (
      <Pagina titulo="Pedir vaso">
        <p>Primeiro escolha a forma e a cor do seu vaso.</p>
        <BotaoLink para="/criar" tipo="principal" className="self-start">
          Criar meu vaso
        </BotaoLink>
      </Pagina>
    );
  return (
    <Pagina titulo="Pedir vaso">
      <Painel className="grid grid-cols-[6rem_1fr] items-center gap-4 sm:grid-cols-[9rem_1fr]">
        <MiniaturaVaso vaso={vaso} hex={hex} alt="Seu vaso" />
        <div>
          <p>
            {mm(vaso.alturaMm)} de altura, {mm(vaso.diametroTopoMm)} de borda
          </p>
          <p className="text-suave">
            {cor}, {material}
            {temPratinho(vaso) ? ', com pratinho' : ''}
          </p>
          <p className="font-semibold">
            {preco ? `${emReais(preco)} cada` : 'Preço a combinar com o ateliê'}
          </p>
          <Link to="/criar" className="inline-flex min-h-11 items-center underline">
            Mudar o vaso
          </Link>
        </div>
      </Painel>
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
      >
        <CampoTexto
          rotulo="Seu nome"
          value={d.nome}
          aoMudar={mudar('nome')}
          erro={erros.nome}
          autoComplete="name"
        />
        <CampoTexto
          rotulo="WhatsApp com DDD"
          type="tel"
          value={d.whatsapp}
          aoMudar={mudar('whatsapp')}
          erro={erros.whatsapp}
          autoComplete="tel-national"
          ajuda="Usado só para falar deste pedido."
        />
        <Campo rotulo="Quantidade" erro={erros.quantidade}>
          {(c) => (
            <div className="flex items-center gap-2">
              <Botao
                aria-label="Diminuir"
                disabled={quantidade <= 1}
                onClick={() => setQuantidade(quantidade - 1)}
              >
                −
              </Botao>
              <input
                {...c}
                className={`${c.className} max-w-20 text-center`}
                inputMode="numeric"
                value={quantidade || ''}
                onChange={(e) =>
                  setQuantidade(Math.min(50, Number(e.target.value.replace(/\D/g, ''))))
                }
              />
              <Botao
                aria-label="Aumentar"
                disabled={quantidade >= 50}
                onClick={() => setQuantidade(quantidade + 1)}
              >
                +
              </Botao>
            </div>
          )}
        </Campo>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-6 accent-texto"
            checked={entrega}
            onChange={(e) => setEntrega(e.target.checked)}
          />
          Quero receber em casa
        </label>
        {entrega && (
          <CampoTexto
            rotulo="Endereço de entrega"
            value={d.endereco}
            aoMudar={mudar('endereco')}
            erro={erros.endereco}
            autoComplete="street-address"
          />
        )}
        <Campo rotulo="Observações (opcional)" erro={erros.observacoes}>
          {(c) => (
            <textarea
              {...c}
              rows={3}
              maxLength={500}
              value={d.observacoes}
              onChange={(e) => mudar('observacoes')(e.target.value)}
            />
          )}
        </Campo>
        {falha && <Aviso tipo="reprovado">{falha}</Aviso>}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-linha pt-4">
          <p>
            {preco && quantidade ? (
              <>
                Total estimado{' '}
                <strong className="font-titulo text-22 font-semibold">
                  {emReais(preco * quantidade)}
                </strong>
              </>
            ) : (
              'O ateliê confirma o preço com você.'
            )}
          </p>
          <Botao tipo="principal" type="submit" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar pedido'}
          </Botao>
        </div>
        <p className="text-14 text-suave">
          Você só paga depois que o ateliê conferir o pedido e confirmar o preço e o prazo. Seus
          dados ficam só com o ateliê, e você pode pedir para apagar.
        </p>
      </form>
    </Pagina>
  );
}

const PARA_CLIENTE: Record<Situacao, string> = {
  novo: 'Recebemos seu pedido. O ateliê vai conferir e confirmar o preço e o prazo.',
  em_analise: 'O ateliê está conferindo seu pedido.',
  aprovado: 'Pedido aprovado. Depois do pagamento, seu vaso vai para a impressão.',
  pago: 'Pagamento recebido. Seu vaso vai para a impressão.',
  enviado_ao_fornecedor: 'Seu vaso está sendo impresso.',
  impresso: 'Seu vaso foi impresso e vai para o acabamento.',
  acabamento: 'Seu vaso está no acabamento.',
  pronto: 'Seu vaso está pronto. O ateliê vai combinar a entrega.',
  entregue: 'Pedido entregue. Aproveite seu vaso!',
  cancelado: 'Este pedido foi cancelado. Se tiver dúvida, fale com o ateliê.',
};
const ETAPAS: { nome: string; de: Situacao[] }[] = [
  { nome: 'Conferência', de: ['novo', 'em_analise'] },
  { nome: 'Pagamento', de: ['aprovado'] },
  { nome: 'Impressão', de: ['pago', 'enviado_ao_fornecedor'] },
  { nome: 'Acabamento', de: ['impresso', 'acabamento'] },
  { nome: 'Entrega', de: ['pronto'] },
];

export function BuscarPedido() {
  const [codigo, setCodigo] = useState('');
  const ir = useNavigate();
  return (
    <Pagina titulo="Acompanhar pedido">
      <form
        className="flex max-w-md flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const limpo = codigo
            .trim()
            .toUpperCase()
            .replace(/^PED[- ]?/, '');
          if (limpo) ir(`/acompanhar/PED-${encodeURIComponent(limpo)}`);
        }}
      >
        <CampoTexto
          rotulo="Código do pedido"
          value={codigo}
          aoMudar={setCodigo}
          placeholder="PED-"
          autoComplete="off"
          autoCapitalize="characters"
          ajuda="O código apareceu quando você enviou o pedido."
        />
        <Botao tipo="principal" type="submit" className="self-start">
          Ver pedido
        </Botao>
      </form>
    </Pagina>
  );
}

export function Acompanhar() {
  const { codigo = '' } = useParams();
  const {
    dados: p,
    erro,
    carregando,
    buscar,
  } = useBusca<PedidoPublico>(`/pedidos/${encodeURIComponent(codigo)}`);
  const loja = useSessao((s) => s.loja);
  const [copiado, setCopiado] = useState('');
  const novo = new URLSearchParams(location.search).has('novo');
  const etapa = p ? ETAPAS.findIndex((e) => e.de.includes(p.situacao)) : -1;
  const copiar = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado('Código Pix copiado.');
    } catch {
      setCopiado('Não deu para copiar. Selecione o código e copie.');
    }
  };
  return (
    <Pagina titulo={p ? `Pedido ${p.codigo}` : 'Acompanhar pedido'}>
      {carregando && <Carregando texto="Buscando o pedido…" />}
      {erro && (
        <>
          <Falha mensagem={erro.message} {...(erro.codigo === 404 ? {} : { tentar: buscar })} />
          <BotaoLink para="/acompanhar" className="self-start">
            Digitar outro código
          </BotaoLink>
        </>
      )}
      {p && (
        <>
          {novo && p.situacao === 'novo' && (
            <Aviso tipo="aprovado">
              Pedido enviado. Guarde o código <strong>{p.codigo}</strong> para acompanhar.
            </Aviso>
          )}
          <p className="text-18">{PARA_CLIENTE[p.situacao]}</p>
          {etapa >= 0 && (
            <ol className="flex flex-col gap-1 sm:flex-row sm:gap-2">
              {ETAPAS.map((e, n) => (
                <li
                  key={e.nome}
                  aria-current={n === etapa ? 'step' : undefined}
                  className={`flex-1 border-l-4 py-1 pl-3 sm:border-t-4 sm:border-l-0 sm:pt-2 sm:pl-0 ${n <= etapa ? 'border-texto' : 'border-linha text-suave'} ${n === etapa ? 'font-semibold' : ''}`}
                >
                  {e.nome}
                  {n < etapa && <span className="text-suave"> (feito)</span>}
                </li>
              ))}
            </ol>
          )}
          {p.pix && (
            <Painel className="flex flex-col gap-4">
              <h2 className="text-22">Pagar com Pix</h2>
              <div className="flex flex-wrap items-start gap-6">
                <img src={p.pix.qr} alt="QR Code do Pix" width={220} height={220} />
                <div className="flex min-w-0 flex-1 basis-60 flex-col gap-3">
                  <p>
                    <strong className="font-titulo text-28 font-semibold">
                      {emReais(p.totalCentavos ?? 0)}
                    </strong>
                    <br />
                    para {p.pix.recebedor}
                  </p>
                  <Campo rotulo="Pix copia e cola">
                    {(c) => (
                      <textarea
                        {...c}
                        readOnly
                        rows={3}
                        value={p.pix?.copiaECola}
                        onFocus={(e) => e.target.select()}
                        className={`${c.className} break-all`}
                      />
                    )}
                  </Campo>
                  <Botao tipo="principal" onClick={() => copiar(p.pix?.copiaECola ?? '')}>
                    Copiar código Pix
                  </Botao>
                  <p aria-live="polite">{copiado}</p>
                  <p className="text-14 text-suave">
                    Confira o nome e o valor no aplicativo do banco antes de pagar. A confirmação é
                    feita pelo ateliê e pode levar algumas horas.
                  </p>
                </div>
              </div>
            </Painel>
          )}
          <Painel>
            <ul className="flex flex-col gap-4">
              {p.itens.map((i, n) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a ordem dos itens não muda
                <li key={n} className="grid grid-cols-[7rem_1fr] items-center gap-4">
                  <img
                    src={`/api/pedidos/${p.codigo}/itens/${n}/imagem.png`}
                    alt={`Vaso ${i.cor}`}
                    className="aspect-[9/7] w-full rounded-campo object-cover"
                  />
                  <div>
                    <p>
                      {i.quantidade} × vaso de {mm(i.alturaMm)} de altura e {mm(i.larguraMm)} de
                      borda
                    </p>
                    <p className="text-suave">
                      {i.cor}, {i.material}
                    </p>
                    {i.precoCentavos && <p>{emReais(i.precoCentavos)} cada</p>}
                  </div>
                </li>
              ))}
            </ul>
            <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-t border-linha pt-4">
              <div>
                <dt className="text-suave">Total</dt>
                <dd>{p.totalCentavos ? emReais(p.totalCentavos) : 'A confirmar'}</dd>
              </div>
              <div>
                <dt className="text-suave">Prazo</dt>
                <dd>
                  {p.prazo
                    ? new Date(`${p.prazo}T12:00`).toLocaleDateString('pt-BR')
                    : 'A confirmar'}
                </dd>
              </div>
              <div>
                <dt className="text-suave">Situação</dt>
                <dd>{NOME_SITUACAO[p.situacao]}</dd>
              </div>
            </dl>
          </Painel>
          {loja?.whatsapp && (
            <BotaoLink
              para={linkWhatsapp(loja.whatsapp, `Olá! Quero falar sobre o pedido ${p.codigo}.`)}
              className="self-start"
            >
              Falar com o ateliê no WhatsApp
            </BotaoLink>
          )}
        </>
      )}
    </Pagina>
  );
}

export const NaoAchou = () => (
  <Pagina titulo="Página não encontrada">
    <p>O endereço pode ter mudado ou estar incompleto.</p>
    <BotaoLink para="/" className="self-start">
      Ir para o início
    </BotaoLink>
  </Pagina>
);
