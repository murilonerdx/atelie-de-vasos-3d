import {
  type Custos,
  calcularPreco,
  emReais,
  esquemaCustos,
  NOME_SITUACAO,
  SITUACOES,
  type Situacao,
  temPratinho,
} from '@atelie/contratos';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  api,
  type ItemPainel,
  type LinhaPedido,
  mensagemDe,
  type Pacote,
  type PedidoPainel,
  type Tarefas,
  useBusca,
  type VasoSalvo,
} from '../api.ts';
import {
  Aviso,
  Botao,
  BotaoLink,
  Campo,
  CampoNumero,
  CampoTexto,
  Carregando,
  Falha,
  Icone,
  Painel,
  problemas,
  Selo,
  TITULO_RESULTADO,
} from '../componentes/basicos.tsx';
import { Pagina } from '../componentes/moldura.tsx';
import { useEditor } from '../editor/estado.ts';

const dia = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00` : iso).toLocaleDateString('pt-BR');
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const GRUPOS = {
  aprovar: ['novo', 'em_analise'],
  receber: ['aprovado'],
  enviar: ['pago'],
  noFornecedor: ['enviado_ao_fornecedor'],
  acabar: ['impresso', 'acabamento'],
  entregar: ['pronto'],
} as const satisfies Record<string, readonly Situacao[]>;
type Grupo = keyof typeof GRUPOS;
const TAREFA: Record<Grupo, (n: number) => string> = {
  aprovar: (n) => plural(n, 'pedido espera sua aprovação', 'pedidos esperam sua aprovação'),
  receber: (n) => plural(n, 'pedido espera o pagamento', 'pedidos esperam o pagamento'),
  enviar: (n) =>
    plural(n, 'pedido pago para mandar imprimir', 'pedidos pagos para mandar imprimir'),
  noFornecedor: (n) => plural(n, 'pedido está com quem imprime', 'pedidos estão com quem imprime'),
  acabar: (n) => plural(n, 'pedido para dar acabamento', 'pedidos para dar acabamento'),
  entregar: (n) => plural(n, 'pedido pronto para entregar', 'pedidos prontos para entregar'),
};

export function Hoje() {
  const { dados: t, erro, carregando, buscar } = useBusca<Tarefas>('/painel/tarefas');
  const grupos = (Object.keys(GRUPOS) as Grupo[]).filter((g) => t?.[g]);
  const c = t?.configurar;
  const faltas = c
    ? [
        c.semFornecedor && 'Cadastrar quem imprime seus vasos',
        c.valoresAConferir > 0 &&
          `Conferir ${plural(c.valoresAConferir, 'valor de exemplo', 'valores de exemplo')}. Até lá, o cliente não vê preço`,
        c.semPix && 'Informar sua chave Pix',
        c.semWhatsapp && 'Informar seu WhatsApp',
      ].filter((x) => typeof x === 'string')
    : [];
  return (
    <Pagina titulo="Para fazer hoje">
      {carregando && <Carregando />}
      {erro && <Falha mensagem={erro.message} tentar={buscar} />}
      {t &&
        (grupos.length ? (
          <ul className="overflow-hidden rounded-painel bg-superficie">
            {grupos.map((g) => (
              <li key={g} className="border-linha not-first:border-t">
                <Link
                  to={`/painel/pedidos?ver=${g}`}
                  className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 text-18 hover:underline sm:px-6"
                >
                  {TAREFA[g](t[g])}
                  <Icone nome="seta" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Painel>
            <p className="text-18">Nenhum pedido precisa de você agora.</p>
            <BotaoLink para="/criar" className="mt-4">
              Criar um vaso
            </BotaoLink>
          </Painel>
        ))}
      {t?.backupAtrasado && (
        <Aviso>
          O backup automático está atrasado. Veja se há espaço no disco e se o programa ficou
          ligado.
        </Aviso>
      )}
      {faltas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-22">Falta configurar</h2>
          <ul className="list-disc pl-5">
            {faltas.map((f) => (
              <li key={f} className="py-1">
                {f}
              </li>
            ))}
          </ul>
          <BotaoLink para="/painel/configuracoes" className="self-start">
            Abrir configurações
          </BotaoLink>
        </section>
      )}
    </Pagina>
  );
}

export function Pedidos() {
  const { dados, erro, carregando, buscar } = useBusca<LinhaPedido[]>('/painel/pedidos');
  const [busca, setBusca] = useSearchParams();
  const ver = busca.get('ver') ?? 'abertos';
  const lista = dados?.filter((p) => {
    if (ver === 'todos') return true;
    if (ver in GRUPOS) return (GRUPOS[ver as Grupo] as readonly Situacao[]).includes(p.situacao);
    return p.situacao !== 'entregue' && p.situacao !== 'cancelado';
  });
  const nomes: [string, string][] = [
    ['abertos', 'Abertos'],
    ['aprovar', 'Aprovar'],
    ['receber', 'Esperam pagamento'],
    ['enviar', 'Mandar imprimir'],
    ['noFornecedor', 'Na impressão'],
    ['acabar', 'Acabamento'],
    ['entregar', 'Entregar'],
    ['todos', 'Todos'],
  ];
  return (
    <Pagina titulo="Pedidos" larga>
      <Campo rotulo="Mostrar">
        {(c) => (
          <select
            {...c}
            value={ver}
            onChange={(e) => setBusca({ ver: e.target.value }, { replace: true })}
            className={`${c.className} max-w-xs`}
          >
            {nomes.map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        )}
      </Campo>
      {carregando && <Carregando />}
      {erro && <Falha mensagem={erro.message} tentar={buscar} />}
      {lista?.length === 0 && <p className="text-suave">Nenhum pedido aqui.</p>}
      {!!lista?.length && (
        <ul className="overflow-hidden rounded-painel bg-superficie">
          {lista.map((p) => (
            <li key={p.id} className="border-linha not-first:border-t">
              <Link
                to={`/painel/pedidos/${p.id}`}
                className="grid grid-cols-2 items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-fundo sm:grid-cols-[1.2fr_1.5fr_1.5fr_1fr] sm:px-6"
              >
                <span className="font-semibold">{p.codigo}</span>
                <span className="max-sm:text-right">{p.cliente}</span>
                <span>{NOME_SITUACAO[p.situacao]}</span>
                <span className="text-right text-suave">
                  {p.totalCentavos ? emReais(p.totalCentavos) : dia(p.criadoEm)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Pagina>
  );
}

type Edicao = { custos: Custos; proprio: number | null };

function ItemDoPedido({
  item,
  editavel,
  edicao,
  mudar,
}: {
  item: ItemPainel;
  editavel: boolean;
  edicao: Edicao;
  mudar: (e: Edicao) => void;
}) {
  const ir = useNavigate();
  const { custos, proprio } = edicao;
  const valido = esquemaCustos.safeParse(custos);
  const preco = valido.success ? calcularPreco(custos) : null;
  const custo = (k: keyof Custos) => ({
    valor: custos[k],
    aoMudar: (v: number) => mudar({ ...edicao, custos: { ...custos, [k]: v } }),
  });
  const v = item.parametros;
  return (
    <Painel className="flex flex-col gap-4">
      <div className="grid grid-cols-[7rem_1fr] items-start gap-4 sm:grid-cols-[13rem_1fr]">
        <img
          src={`/api/painel/itens/${item.id}/imagem.png`}
          alt={`Vaso ${item.cor}`}
          className="aspect-[9/7] w-full rounded-campo object-cover"
        />
        <div className="flex flex-col items-start gap-1">
          <p className="font-semibold">
            {item.quantidade} × {item.cor}, {item.material}
          </p>
          <p className="text-suave">
            {Math.round(v.alturaMm)} mm de altura, {Math.round(v.diametroTopoMm)} mm de borda, cerca
            de {Math.round(item.gramas)} g{temPratinho(v) ? ' com pratinho' : ''}
          </p>
          <Selo resultado={item.resultado}>{TITULO_RESULTADO[item.resultado]}</Selo>
          <Botao
            tipo="simples"
            className="px-0!"
            onClick={() => {
              useEditor.getState().abrir({ vaso: v, cor: item.cor });
              ir('/criar');
            }}
          >
            Abrir uma cópia no editor
          </Botao>
        </div>
      </div>
      {problemas(item.conferencia).map((i) => (
        <Aviso key={i.verificacao} tipo={i.resultado}>
          {i.mensagem}
        </Aviso>
      ))}
      {editavel ? (
        <>
          <details open className="border-t border-linha pt-2">
            <summary className="min-h-11 py-2 font-semibold">Custos por unidade</summary>
            <div className="grid gap-4 sm:grid-cols-3">
              <CampoNumero
                rotulo="Impressão"
                escala={100}
                prefixo="R$"
                {...custo('fornecedorCentavos')}
              />
              <CampoNumero rotulo="Frete" escala={100} prefixo="R$" {...custo('freteCentavos')} />
              <CampoNumero
                rotulo="Embalagem"
                escala={100}
                prefixo="R$"
                {...custo('embalagemCentavos')}
              />
              <CampoNumero rotulo="Acabamento" sufixo="min" {...custo('acabamentoMinutos')} />
              <CampoNumero
                rotulo="Sua hora"
                escala={100}
                prefixo="R$"
                {...custo('valorHoraCentavos')}
              />
              <CampoNumero rotulo="Planta" escala={100} prefixo="R$" {...custo('plantaCentavos')} />
              <CampoNumero rotulo="Reserva para perdas" sufixo="%" {...custo('reservaPct')} />
              <CampoNumero rotulo="Margem" sufixo="%" {...custo('margemPct')} />
              <CampoNumero rotulo="Taxas e impostos" sufixo="%" {...custo('taxasPct')} />
            </div>
          </details>
          {preco ? (
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
              <dt className="text-suave">Custo de uma unidade</dt>
              <dd className="text-right">{emReais(preco.custoDiretoCentavos)}</dd>
              <dt className="text-suave">Com a reserva</dt>
              <dd className="text-right">{emReais(preco.comReservaCentavos)}</dd>
              <dt className="font-semibold">Preço sugerido</dt>
              <dd className="text-right font-semibold">{emReais(preco.precoCentavos)}</dd>
            </dl>
          ) : (
            <Aviso tipo="reprovado">
              {valido.error?.issues[0]?.message ?? 'Confira os custos.'}
            </Aviso>
          )}
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-6 accent-texto"
              checked={proprio !== null}
              onChange={(e) =>
                mudar({ ...edicao, proprio: e.target.checked ? (preco?.precoCentavos ?? 0) : null })
              }
            />
            Definir outro preço
          </label>
          {proprio !== null && (
            <div className="max-w-56">
              <CampoNumero
                rotulo="Preço por unidade"
                escala={100}
                prefixo="R$"
                valor={proprio}
                aoMudar={(n) => mudar({ ...edicao, proprio: n })}
                aviso={
                  preco && proprio < preco.comReservaCentavos
                    ? 'Este preço não cobre o custo.'
                    : undefined
                }
              />
            </div>
          )}
        </>
      ) : (
        item.precoCentavos && <p>{emReais(item.precoCentavos)} cada</p>
      )}
    </Painel>
  );
}

const PROXIMO: Partial<Record<Situacao, { para: Situacao; botao: string; explica: string }>> = {
  aprovado: {
    para: 'pago',
    botao: 'Recebi o pagamento',
    explica: 'Confira no seu banco se o valor caiu antes de confirmar.',
  },
  pago: {
    para: 'enviado_ao_fornecedor',
    botao: 'Já enviei para impressão',
    explica: 'Gere os arquivos, envie para quem imprime e confirme aqui.',
  },
  enviado_ao_fornecedor: {
    para: 'impresso',
    botao: 'As peças chegaram',
    explica: 'Confira as medidas e o furo com a lista da ficha técnica.',
  },
  impresso: {
    para: 'acabamento',
    botao: 'Começar o acabamento',
    explica: 'As peças estão com você.',
  },
  acabamento: { para: 'pronto', botao: 'Terminei o acabamento', explica: '' },
  pronto: { para: 'entregue', botao: 'Entreguei ao cliente', explica: '' },
};

export function PedidoDoArtesao() {
  const { id = '' } = useParams();
  const { dados: p, erro, buscar } = useBusca<PedidoPainel>(`/painel/pedidos/${id}`);
  const [edicoes, setEdicoes] = useState<Record<string, Edicao>>({});
  const [prazo, setPrazo] = useState('');
  const [falha, setFalha] = useState('');
  const [feito, setFeito] = useState('');
  const [ocupado, setOcupado] = useState('');
  const [nota, setNota] = useState('');
  const cancelar = useRef<HTMLDialogElement>(null);
  const apagar = useRef<HTMLDialogElement>(null);

  if (erro)
    return (
      <Pagina titulo="Pedido">
        <Falha mensagem={erro.message} tentar={buscar} />
      </Pagina>
    );
  if (!p)
    return (
      <Pagina titulo="Pedido">
        <Carregando />
      </Pagina>
    );

  const fazer = async (nome: string, f: () => Promise<unknown>) => {
    setFalha('');
    setFeito('');
    setOcupado(nome);
    try {
      await f();
      await buscar();
    } catch (e) {
      setFalha(mensagemDe(e));
    }
    setOcupado('');
  };
  const rota = `/painel/pedidos/${id}`;
  const editavel = p.situacao === 'novo' || p.situacao === 'em_analise';
  const reprovado = p.itens.some((i) => i.resultado === 'reprovado');
  const edicaoDe = (i: ItemPainel): Edicao => edicoes[i.id] ?? { custos: i.custos, proprio: null };
  const precoDe = (i: ItemPainel) => {
    const e = edicaoDe(i);
    return (
      e.proprio ??
      (esquemaCustos.safeParse(e.custos).success ? calcularPreco(e.custos).precoCentavos : 0)
    );
  };
  const total = p.itens.reduce((s, i) => s + precoDe(i) * i.quantidade, 0);
  const proximo = PROXIMO[p.situacao];
  const encerrado = p.situacao === 'entregue' || p.situacao === 'cancelado';
  const enviado = SITUACOES.indexOf(p.situacao) >= SITUACOES.indexOf('enviado_ao_fornecedor');
  const hoje = new Date().toLocaleDateString('sv-SE');
  const linkPedido = `${location.origin}/acompanhar/${p.codigo}`;
  const zapCliente = (texto: string) =>
    `https://wa.me/${p.cliente?.whatsapp}?text=${encodeURIComponent(texto)}`;

  return (
    <Pagina titulo={`Pedido ${p.codigo}`}>
      <p className="text-18">
        <strong>{NOME_SITUACAO[p.situacao]}</strong>
        <span className="text-suave">
          , feito em {dia(p.criadoEm)}
          {p.prazo ? `, prazo ${dia(p.prazo)}` : ''}
          {p.totalCentavos ? `, total ${emReais(p.totalCentavos)}` : ''}
        </span>
      </p>
      <div aria-live="polite" className="empty:hidden">
        {falha && <Aviso tipo="reprovado">{falha}</Aviso>}
        {feito && <Aviso tipo="aprovado">{feito}</Aviso>}
      </div>

      {proximo && (
        <Painel className="flex flex-col items-start gap-3">
          <h2 className="text-22">Próximo passo</h2>
          {proximo.explica && <p>{proximo.explica}</p>}
          {p.situacao === 'aprovado' && p.cliente && (
            <BotaoLink
              para={zapCliente(
                `Olá, ${p.cliente.nome}! Seu pedido ${p.codigo} foi aprovado: ${emReais(p.totalCentavos ?? 0)}, com prazo até ${p.prazo ? dia(p.prazo) : 'a combinar'}. Para pagar com Pix e acompanhar: ${linkPedido}`,
              )}
            >
              Avisar o cliente no WhatsApp
            </BotaoLink>
          )}
          <Botao
            tipo="principal"
            disabled={!!ocupado || (p.situacao === 'pago' && p.pacotes.length === 0)}
            onClick={() =>
              fazer('mudar', () => api.enviar(`${rota}/situacao`, { para: proximo.para }))
            }
          >
            {proximo.botao}
          </Botao>
        </Painel>
      )}

      {!editavel && p.situacao !== 'cancelado' && (
        <Arquivos
          pedido={p}
          ocupado={ocupado === 'pacote'}
          enviado={enviado}
          gerar={() =>
            fazer('pacote', async () => {
              await api.enviar(`${rota}/pacote`, {});
              setFeito('Arquivos prontos. Baixe e envie para quem imprime.');
            })
          }
          baixar={(x) => fazer('baixar', () => api.baixar(`/painel/pacotes/${x.id}/arquivo`))}
        />
      )}

      {p.itens.map((i) => (
        <ItemDoPedido
          key={i.id}
          item={i}
          editavel={editavel}
          edicao={edicaoDe(i)}
          mudar={(e) => setEdicoes((a) => ({ ...a, [i.id]: e }))}
        />
      ))}

      {editavel && (
        <Painel className="flex flex-col gap-4">
          <h2 className="text-22">Aprovar</h2>
          {!p.precoConferido && (
            <Aviso>
              Alguns custos ainda são valores de exemplo. Confira cada um antes de aprovar.
            </Aviso>
          )}
          {reprovado && (
            <Aviso tipo="reprovado">
              Um dos vasos não pode ser impresso. Combine a mudança com o cliente e peça um pedido
              novo.
            </Aviso>
          )}
          <div className="max-w-56">
            <CampoTexto rotulo="Prazo" type="date" min={hoje} value={prazo} aoMudar={setPrazo} />
          </div>
          <p>
            Total do pedido{' '}
            <strong className="font-titulo text-28 font-semibold">{emReais(total)}</strong>
          </p>
          <Botao
            tipo="principal"
            className="self-start"
            disabled={!!ocupado || reprovado || !prazo || !total}
            onClick={() =>
              fazer('aprovar', async () => {
                if (document.querySelector('[data-ruim]'))
                  throw new Error('Corrija os custos marcados antes de aprovar.');
                await api.enviar(`${rota}/aprovar`, {
                  prazo,
                  itens: p.itens.map((i) => ({
                    id: i.id,
                    custos: edicaoDe(i).custos,
                    precoCentavos: edicaoDe(i).proprio,
                  })),
                });
                setFeito('Pedido aprovado. O preço ficou guardado e não muda mais.');
              })
            }
          >
            Aprovar pedido
          </Botao>
          {!prazo && <p className="text-14 text-suave">Escolha o prazo para aprovar.</p>}
        </Painel>
      )}

      <Painel className="flex flex-col gap-3">
        <h2 className="text-22">Cliente</h2>
        {p.cliente ? (
          <>
            <p>
              {p.cliente.nome}
              {p.endereco && (
                <>
                  <br />
                  {p.endereco}
                </>
              )}
            </p>
            {p.observacoes && <p className="whitespace-pre-line">“{p.observacoes}”</p>}
            <div className="flex flex-wrap gap-2">
              <BotaoLink para={zapCliente(`Olá, ${p.cliente.nome}! Sobre o pedido ${p.codigo}: `)}>
                Conversar no WhatsApp
              </BotaoLink>
              <Botao
                onClick={() =>
                  fazer('baixar', () => api.baixar(`/painel/clientes/${p.cliente?.id}/exportar`))
                }
              >
                Baixar dados do cliente
              </Botao>
              <Botao tipo="perigo" onClick={() => apagar.current?.showModal()}>
                Apagar dados do cliente
              </Botao>
            </div>
          </>
        ) : (
          <p className="text-suave">Os dados deste cliente foram apagados.</p>
        )}
      </Painel>

      <Painel>
        <h2 className="mb-3 text-22">Histórico</h2>
        <ol className="flex flex-col gap-2">
          {p.eventos.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-x-3">
              <span className="text-suave">
                {new Date(e.quando).toLocaleString('pt-BR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </span>
              <span>{NOME_SITUACAO[e.para]}</span>
              {e.nota && <span className="w-full text-suave">{e.nota}</span>}
            </li>
          ))}
        </ol>
      </Painel>
      {!encerrado && (
        <Botao
          tipo="perigo"
          className="self-start"
          onClick={() => {
            setNota('');
            cancelar.current?.showModal();
          }}
        >
          Cancelar pedido
        </Botao>
      )}

      <dialog
        ref={cancelar}
        aria-labelledby="titulo-cancelar"
        className="m-auto w-[min(92vw,28rem)] rounded-painel bg-superficie p-6 text-texto shadow-flutua"
      >
        <div className="flex flex-col gap-4">
          <h2 id="titulo-cancelar" className="text-22">
            Cancelar o pedido {p.codigo}?
          </h2>
          <p>
            {enviado
              ? 'As peças já foram para impressão. Escreva o motivo.'
              : 'O pedido não poderá ser reaberto.'}
          </p>
          <CampoTexto
            rotulo={enviado ? 'Motivo' : 'Motivo (opcional)'}
            value={nota}
            aoMudar={setNota}
            maxLength={500}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={() => cancelar.current?.close()}>Voltar</Botao>
            <Botao
              tipo="perigo"
              disabled={enviado && !nota.trim()}
              onClick={() => {
                cancelar.current?.close();
                fazer('mudar', () => api.enviar(`${rota}/situacao`, { para: 'cancelado', nota }));
              }}
            >
              Cancelar pedido
            </Botao>
          </div>
        </div>
      </dialog>
      <dialog
        ref={apagar}
        aria-labelledby="titulo-apagar"
        className="m-auto w-[min(92vw,28rem)] rounded-painel bg-superficie p-6 text-texto shadow-flutua"
      >
        <div className="flex flex-col gap-4">
          <h2 id="titulo-apagar" className="text-22">
            Apagar os dados do cliente?
          </h2>
          <p>
            Nome, WhatsApp, endereço e observações são apagados para sempre em todos os pedidos
            deste WhatsApp: {p.pedidosDaPessoa.join(', ')}. Os pedidos continuam, sem os dados
            pessoais. Cópias de segurança antigas somem em até 14 dias.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={() => apagar.current?.close()}>Voltar</Botao>
            <Botao
              tipo="perigo"
              onClick={() => {
                apagar.current?.close();
                fazer('apagar', () =>
                  api.enviar(`/painel/clientes/${p.cliente?.id}`, undefined, 'DELETE'),
                );
              }}
            >
              Apagar para sempre
            </Botao>
          </div>
        </div>
      </dialog>
    </Pagina>
  );
}

function Arquivos({
  pedido: p,
  ocupado,
  enviado,
  gerar,
  baixar,
}: {
  pedido: PedidoPainel;
  ocupado: boolean;
  enviado: boolean;
  gerar: () => void;
  baixar: (p: Pacote) => void;
}) {
  const [atual, ...antigos] = p.pacotes;
  const [copiado, setCopiado] = useState('');
  return (
    <Painel className="flex flex-col gap-4">
      <h2 className="text-22">Arquivos para impressão</h2>
      {atual ? (
        <>
          <p>
            Versão {atual.versao}, gerada em {dia(atual.criadoEm)}. Baixe o arquivo, abra a conversa
            e anexe.
          </p>
          <div className="flex flex-wrap gap-2">
            <Botao onClick={() => baixar(atual)}>Baixar {atual.arquivo}</Botao>
            {p.fornecedor?.whatsapp && (
              <BotaoLink
                para={`https://wa.me/${p.fornecedor.whatsapp}?text=${encodeURIComponent(atual.mensagem)}`}
              >
                Abrir WhatsApp de {p.fornecedor.nome}
              </BotaoLink>
            )}
            <Botao
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(atual.mensagem);
                  setCopiado('Mensagem copiada');
                } catch {
                  setCopiado('Não deu para copiar. Abra a mensagem abaixo e copie.');
                }
              }}
            >
              {copiado || 'Copiar mensagem'}
            </Botao>
          </div>
          <details>
            <summary className="min-h-11 py-2">Ver a mensagem</summary>
            <p className="rounded-campo bg-fundo p-3 whitespace-pre-line">{atual.mensagem}</p>
          </details>
        </>
      ) : (
        <p>Inclui as peças, a ficha técnica, uma imagem e a mensagem. Sem dados do cliente.</p>
      )}
      {!p.fornecedor && (
        <Aviso>
          Quem imprime ainda não foi cadastrado.{' '}
          <Link className="underline" to="/painel/configuracoes#fornecedores">
            Cadastrar
          </Link>
        </Aviso>
      )}
      {enviado && atual && (
        <p className="text-suave">
          Se gerar outra versão, avise quem imprime para descartar a anterior.
        </p>
      )}
      <Botao onClick={gerar} disabled={ocupado} className="self-start">
        {ocupado
          ? 'Preparando os arquivos…'
          : atual
            ? 'Gerar nova versão'
            : 'Gerar arquivos para impressão'}
      </Botao>
      {antigos.length > 0 && (
        <details>
          <summary className="min-h-11 py-2">Versões antigas</summary>
          <ul className="flex flex-col items-start">
            {antigos.map((x) => (
              <li key={x.id}>
                <Botao tipo="simples" onClick={() => baixar(x)}>
                  {x.arquivo}
                </Botao>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Painel>
  );
}

export function MeusVasos() {
  const { dados, erro, carregando, buscar } = useBusca<VasoSalvo[]>('/painel/vasos');
  const [falha, setFalha] = useState('');
  const [apagando, setApagando] = useState<VasoSalvo | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const ir = useNavigate();
  const fazer = async (f: () => Promise<unknown>) => {
    setFalha('');
    try {
      await f();
    } catch (e) {
      setFalha(mensagemDe(e));
    }
    await buscar();
  };
  return (
    <Pagina titulo="Meus vasos" larga>
      <BotaoLink para="/criar" tipo="principal" className="self-start">
        Criar vaso
      </BotaoLink>
      {falha && <Aviso tipo="reprovado">{falha}</Aviso>}
      {carregando && <Carregando />}
      {erro && <Falha mensagem={erro.message} tentar={buscar} />}
      {dados?.length === 0 && (
        <p className="text-suave">
          Nenhum vaso salvo. Crie um e toque em Salvar para ele aparecer aqui.
        </p>
      )}
      <ul className="flex flex-col">
        {dados?.map((v) => (
          <li
            key={v.id}
            className="grid grid-cols-[7rem_1fr] items-center gap-4 border-t border-linha py-4 sm:grid-cols-[10rem_1fr_auto] sm:gap-8"
          >
            <img
              src={`/api/painel/vasos/${v.id}/imagem.png`}
              alt=""
              loading="lazy"
              className="aspect-[9/7] w-full rounded-campo object-cover"
            />
            <div>
              <h2 className="text-22">{v.nome}</h2>
              {v.resultado === 'reprovado' && (
                <p>
                  <Selo resultado="reprovado">Precisa de ajuste e não aparece na vitrine</Selo>
                </p>
              )}
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-6 accent-texto"
                  checked={v.publicado}
                  onChange={(e) => {
                    const { nome, parametros, cor } = v;
                    const corpo = { nome, parametros, cor, publicado: e.target.checked };
                    fazer(() => api.enviar(`/painel/vasos/${v.id}`, corpo, 'PUT'));
                  }}
                />
                Na vitrine
              </label>
            </div>
            <div className="flex gap-2 max-sm:col-span-2">
              <Botao
                aria-label={`Editar ${v.nome}`}
                onClick={() => {
                  const { id, nome, publicado, parametros, cor } = v;
                  useEditor
                    .getState()
                    .abrir({ vaso: parametros, cor, salvo: { id, nome, publicado } });
                  ir('/criar');
                }}
              >
                Editar
              </Botao>
              <Botao
                tipo="perigo"
                aria-label={`Apagar ${v.nome}`}
                onClick={() => {
                  setApagando(v);
                  dialogo.current?.showModal();
                }}
              >
                Apagar
              </Botao>
            </div>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialogo}
        aria-labelledby="titulo-apagar-vaso"
        className="m-auto w-[min(92vw,26rem)] rounded-painel bg-superficie p-6 text-texto shadow-flutua"
      >
        <h2 id="titulo-apagar-vaso" className="text-22">
          Apagar “{apagando?.nome}”?
        </h2>
        <p className="my-4">Os pedidos já feitos com este vaso continuam iguais.</p>
        <div className="flex justify-end gap-2">
          <Botao onClick={() => dialogo.current?.close()}>Voltar</Botao>
          <Botao
            tipo="perigo"
            onClick={() => {
              dialogo.current?.close();
              const salvo = useEditor.getState().salvo;
              if (salvo?.id === apagando?.id) useEditor.setState({ salvo: null });
              fazer(() => api.enviar(`/painel/vasos/${apagando?.id}`, undefined, 'DELETE'));
            }}
          >
            Apagar vaso
          </Botao>
        </div>
      </dialog>
    </Pagina>
  );
}
