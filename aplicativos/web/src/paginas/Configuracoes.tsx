import {
  AREA_UTIL_PADRAO,
  type ChaveConfiguracao,
  type Configuracoes,
  type CorDisponivel,
  LIMITE_CORES,
  MATERIAIS,
} from '@atelie/contratos';
import { type ReactNode, useState } from 'react';
import {
  api,
  ErroApi,
  type Fornecedor,
  mensagemDe,
  type RespostaConfiguracoes,
  useBusca,
} from '../api.ts';
import {
  Aviso,
  Botao,
  CampoNumero,
  CampoTexto,
  Carregando,
  Falha,
  Painel,
} from '../componentes/basicos.tsx';
import { Pagina, useSessao } from '../componentes/moldura.tsx';

const CONFIRA = 'Valor de exemplo. Confira e salve.';

export function TelaConfiguracoes() {
  const { dados, erro, carregando, buscar } =
    useBusca<RespostaConfiguracoes>('/painel/configuracoes');
  return (
    <Pagina titulo="Configurações">
      {carregando && <Carregando />}
      {erro && <Falha mensagem={erro.message} tentar={buscar} />}
      {dados && <Formularios dados={dados} buscar={buscar} />}
      <Fornecedores />
    </Pagina>
  );
}

function Formularios({
  dados,
  buscar,
}: {
  dados: RespostaConfiguracoes;
  buscar: () => Promise<void>;
}) {
  const [v, setV] = useState(dados.valores);
  const recarregarLoja = useSessao((s) => s.carregar);
  const aviso = (k: ChaveConfiguracao) => (dados.aConferir.includes(k) ? CONFIRA : undefined);
  const mudar =
    <K extends ChaveConfiguracao>(k: K) =>
    (valor: Configuracoes[K]) =>
      setV((a) => ({ ...a, [k]: valor }));
  const salvar = async (chaves: ChaveConfiguracao[]) => {
    const parte = Object.fromEntries(chaves.map((k) => [k, v[k]]));
    const r = await api.enviar<RespostaConfiguracoes>('/painel/configuracoes', parte, 'PUT');
    // Traz de volta o formato guardado (por exemplo, o WhatsApp só com números).
    setV((a) => ({ ...a, ...Object.fromEntries(chaves.map((k) => [k, r.valores[k]])) }));
    await Promise.all([buscar(), recarregarLoja()]);
  };
  const dinheiro = (k: ChaveConfiguracao) => ({
    escala: 100 as const,
    prefixo: 'R$',
    valor: v[k] as number,
    aoMudar: mudar(k) as (n: number) => void,
    aviso: aviso(k),
  });
  const numero = (k: ChaveConfiguracao, sufixo: string) => ({
    sufixo,
    valor: v[k] as number,
    aoMudar: mudar(k) as (n: number) => void,
    aviso: aviso(k),
  });
  return (
    <>
      <Bloco titulo="Seu ateliê" salvar={() => salvar(['nomeAtelie', 'whatsapp'])}>
        {(erros) => (
          <>
            <CampoTexto
              rotulo="Nome do ateliê"
              value={v.nomeAtelie}
              aoMudar={mudar('nomeAtelie')}
              erro={erros.nomeAtelie}
            />
            <CampoTexto
              rotulo="Seu WhatsApp"
              type="tel"
              value={v.whatsapp}
              aoMudar={mudar('whatsapp')}
              erro={erros.whatsapp}
              ajuda="Aparece para os clientes e na ficha de impressão."
            />
          </>
        )}
      </Bloco>
      <Bloco
        titulo="Pix"
        texto="O dinheiro vai direto para sua conta. Antes de vender, faça um Pix de R$ 0,01 para testar."
        salvar={() => salvar(['pixChave', 'pixNome', 'pixCidade'])}
      >
        {(erros) => (
          <>
            <CampoTexto
              rotulo="Chave Pix"
              value={v.pixChave}
              aoMudar={mudar('pixChave')}
              erro={erros.pixChave}
              ajuda="Celular precisa começar com +55."
              autoComplete="off"
            />
            <CampoTexto
              rotulo="Nome de quem recebe"
              value={v.pixNome}
              aoMudar={mudar('pixNome')}
              erro={erros.pixNome}
              ajuda="Igual ao do banco. Só as primeiras 25 letras aparecem."
            />
            <CampoTexto
              rotulo="Cidade de quem recebe"
              value={v.pixCidade}
              aoMudar={mudar('pixCidade')}
              erro={erros.pixCidade}
            />
          </>
        )}
      </Bloco>
      <Bloco
        titulo="Custos e preço"
        texto="Valem para pedidos novos. Pedido aprovado não muda de preço."
        salvar={() =>
          salvar([
            'fornecedorCentavosPorGrama',
            'fornecedorMinimoCentavos',
            'freteCentavos',
            'embalagemCentavos',
            'acabamentoMinutos',
            'valorHoraCentavos',
            'plantaCentavos',
            'reservaPct',
            'margemPct',
            'taxasPct',
          ])
        }
      >
        {(erros) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoNumero
              rotulo="Impressão, por grama"
              ajuda="Quanto quem imprime cobra."
              {...dinheiro('fornecedorCentavosPorGrama')}
              erro={erros.fornecedorCentavosPorGrama}
            />
            <CampoNumero
              rotulo="Impressão, valor mínimo por vaso"
              {...dinheiro('fornecedorMinimoCentavos')}
              erro={erros.fornecedorMinimoCentavos}
            />
            <CampoNumero
              rotulo="Frete até você, por vaso"
              {...dinheiro('freteCentavos')}
              erro={erros.freteCentavos}
            />
            <CampoNumero
              rotulo="Embalagem"
              {...dinheiro('embalagemCentavos')}
              erro={erros.embalagemCentavos}
            />
            <CampoNumero
              rotulo="Tempo de acabamento"
              {...numero('acabamentoMinutos', 'min')}
              erro={erros.acabamentoMinutos}
            />
            <CampoNumero
              rotulo="Valor da sua hora"
              {...dinheiro('valorHoraCentavos')}
              erro={erros.valorHoraCentavos}
            />
            <CampoNumero
              rotulo="Planta"
              {...dinheiro('plantaCentavos')}
              erro={erros.plantaCentavos}
            />
            <CampoNumero
              rotulo="Reserva para perdas"
              {...numero('reservaPct', '%')}
              erro={erros.reservaPct}
            />
            <CampoNumero
              rotulo="Margem"
              ajuda="Parte do preço que fica com você."
              {...numero('margemPct', '%')}
              erro={erros.margemPct}
            />
            <CampoNumero
              rotulo="Taxas e impostos"
              {...numero('taxasPct', '%')}
              erro={erros.taxasPct}
            />
          </div>
        )}
      </Bloco>
      <Bloco
        titulo="Cores"
        texto="As cores que quem imprime tem em estoque."
        salvar={() => salvar(['cores'])}
      >
        {() => <Cores cores={v.cores} mudar={mudar('cores')} aviso={aviso('cores')} />}
      </Bloco>
    </>
  );
}

function Bloco({
  titulo,
  texto,
  salvar,
  children,
}: {
  titulo: string;
  texto?: string;
  salvar: () => Promise<void>;
  children: (erros: Record<string, string>) => ReactNode;
}) {
  const [estado, setEstado] = useState<'' | 'salvando' | 'salvo'>('');
  const [falha, setFalha] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  return (
    <Painel>
      <form
        noValidate
        className="flex flex-col gap-4"
        onChange={() => setEstado('')}
        onSubmit={async (e) => {
          e.preventDefault();
          if (e.currentTarget.querySelector('[data-ruim]'))
            return setFalha('Corrija os campos marcados.');
          setEstado('salvando');
          setFalha('');
          setErros({});
          try {
            await salvar();
            setEstado('salvo');
          } catch (x) {
            if (x instanceof ErroApi) setErros(x.campos);
            setFalha(mensagemDe(x));
            setEstado('');
          }
        }}
      >
        <h2 className="text-22">{titulo}</h2>
        {texto && <p>{texto}</p>}
        {children(erros)}
        <div aria-live="polite" className="empty:hidden">
          {falha && <Aviso tipo="reprovado">{falha}</Aviso>}
          {estado === 'salvo' && <Aviso tipo="aprovado">Salvo.</Aviso>}
        </div>
        <Botao type="submit" disabled={estado === 'salvando'} className="self-start">
          {estado === 'salvando'
            ? 'Salvando…'
            : `Salvar ${titulo.replace(/^(Custos|Cores|Seu)/, (x) => x.toLowerCase())}`}
        </Botao>
      </form>
    </Painel>
  );
}

function Cores({
  cores,
  mudar,
  aviso,
}: {
  cores: CorDisponivel[];
  mudar: (c: CorDisponivel[]) => void;
  aviso: string | undefined;
}) {
  const trocar = (n: number, parte: Partial<CorDisponivel>) =>
    mudar(cores.map((c, i) => (i === n ? { ...c, ...parte } : c)));
  return (
    <>
      {aviso && <p className="text-14 font-semibold text-atencao">{aviso}</p>}
      <ul className="flex flex-col gap-2">
        {cores.map((c, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: o nome muda enquanto a pessoa digita
          <li key={n} className="flex items-center gap-2">
            <input
              type="color"
              aria-label={`Tom de ${c.nome || 'nova cor'}`}
              value={c.hex}
              onChange={(e) => trocar(n, { hex: e.target.value })}
              className="size-11 shrink-0 rounded-campo border border-campo bg-superficie p-1"
            />
            <input
              aria-label="Nome da cor"
              value={c.nome}
              maxLength={30}
              onChange={(e) => trocar(n, { nome: e.target.value })}
              className="min-h-11 min-w-0 flex-1 rounded-campo border border-campo bg-superficie px-3"
            />
            {c.hex2 && (
              <input
                type="color"
                aria-label={`Segundo tom de ${c.nome || 'nova cor'}`}
                value={c.hex2}
                onChange={(e) => trocar(n, { hex2: e.target.value })}
                className="size-11 shrink-0 rounded-campo border border-campo bg-superficie p-1"
              />
            )}
            <Botao
              tipo="simples"
              disabled={cores.length === 1}
              aria-label={`Tirar ${c.nome}`}
              onClick={() => mudar(cores.filter((_, i) => i !== n))}
            >
              Tirar
            </Botao>
          </li>
        ))}
      </ul>
      <Botao
        className="self-start"
        disabled={cores.length >= LIMITE_CORES}
        onClick={() => mudar([...cores, { nome: '', hex: '#c9b79c' }])}
      >
        Adicionar cor
      </Botao>
      <p className="text-14 text-suave">
        Deixe só as cores que quem imprime consegue fazer. Cor com dois tons usa um fio que muda de
        cor sozinho.
      </p>
    </>
  );
}

type Rascunho = Omit<Fornecedor, 'id'> & { id?: string };
const NOVO: Rascunho = {
  nome: '',
  whatsapp: '',
  areaUtil: AREA_UTIL_PADRAO,
  materiais: ['PETG'],
  bicoMm: 0.4,
  padrao: false,
};

function Fornecedores() {
  const { dados, erro, buscar } = useBusca<Fornecedor[]>('/painel/fornecedores');
  const recarregarLoja = useSessao((s) => s.carregar);
  const [f, setF] = useState<Rascunho | null>(null);
  const [falha, setFalha] = useState('');
  const mudar = (parte: Partial<Rascunho>) => setF((a) => a && { ...a, ...parte });
  const enviar = async (acao: () => Promise<unknown>) => {
    setFalha('');
    try {
      await acao();
      setF(null);
      await Promise.all([buscar(), recarregarLoja()]);
    } catch (e) {
      setFalha(mensagemDe(e));
    }
  };
  return (
    <Painel className="flex flex-col gap-4">
      <h2 id="fornecedores" className="text-22">
        Quem imprime
      </h2>
      <p>
        O tamanho da impressora e os materiais do contato principal definem o que o cliente pode
        pedir.
      </p>
      {erro && <Falha mensagem={erro.message} tentar={buscar} />}
      {dados?.length === 0 && !f && (
        <Aviso>
          Ninguém cadastrado. Usamos uma impressora comum de 220 × 220 × 250 mm até você informar.
        </Aviso>
      )}
      <ul className="flex flex-col">
        {dados?.map((x) => (
          <li
            key={x.id}
            className="flex flex-wrap items-center justify-between gap-2 border-t border-linha py-3"
          >
            <p>
              <strong>{x.nome}</strong> {x.padrao && '(principal)'}
              <br />
              <span className="text-suave">
                {x.areaUtil.larguraMm} × {x.areaUtil.profundidadeMm} × {x.areaUtil.alturaMm} mm,{' '}
                {x.materiais.join(', ')}
              </span>
            </p>
            <Botao aria-label={`Editar ${x.nome}`} onClick={() => setF(x)}>
              Editar
            </Botao>
          </li>
        ))}
      </ul>
      {!f && (
        <Botao className="self-start" onClick={() => setF({ ...NOVO, padrao: !dados?.length })}>
          Cadastrar quem imprime
        </Botao>
      )}
      {f && (
        <form
          noValidate
          key={f.id ?? 'novo'}
          className="flex flex-col gap-4 border-t border-linha pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            const { id, ...corpo } = f;
            enviar(() =>
              id
                ? api.enviar(`/painel/fornecedores/${id}`, corpo, 'PUT')
                : api.enviar('/painel/fornecedores', corpo),
            );
          }}
        >
          <CampoTexto rotulo="Nome" value={f.nome} aoMudar={(nome) => mudar({ nome })} />
          <CampoTexto
            rotulo="WhatsApp"
            type="tel"
            value={f.whatsapp}
            aoMudar={(whatsapp) => mudar({ whatsapp })}
          />
          <fieldset>
            <legend className="mb-2 font-semibold">Maior peça que cabe na impressora</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              {(
                [
                  ['larguraMm', 'Largura'],
                  ['profundidadeMm', 'Profundidade'],
                  ['alturaMm', 'Altura'],
                ] as const
              ).map(([k, nome]) => (
                <CampoNumero
                  key={k}
                  rotulo={nome}
                  sufixo="mm"
                  valor={f.areaUtil[k]}
                  aoMudar={(n) => mudar({ areaUtil: { ...f.areaUtil, [k]: n } })}
                />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1 font-semibold">Materiais</legend>
            <div className="flex flex-wrap gap-6">
              {MATERIAIS.map((m) => (
                <label key={m} className="flex min-h-11 items-center gap-2">
                  <input
                    type="checkbox"
                    className="size-6 accent-texto"
                    checked={f.materiais.includes(m)}
                    onChange={(e) =>
                      mudar({
                        materiais: e.target.checked
                          ? [...f.materiais, m]
                          : f.materiais.filter((x) => x !== m),
                      })
                    }
                  />
                  {m}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="max-w-40">
            <CampoNumero
              rotulo="Bico"
              sufixo="mm"
              valor={f.bicoMm}
              aoMudar={(bicoMm) => mudar({ bicoMm })}
            />
          </div>
          {f.bicoMm !== 0.4 && (
            <Aviso>
              A conferência dos vasos foi feita para bico de 0,4 mm. Confirme a parede mínima com
              quem imprime.
            </Aviso>
          )}
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-6 accent-texto"
              checked={f.padrao}
              onChange={(e) => mudar({ padrao: e.target.checked })}
            />
            Contato principal
          </label>
          {falha && <Aviso tipo="reprovado">{falha}</Aviso>}
          <div className="flex flex-wrap gap-2">
            <Botao type="submit">Salvar contato</Botao>
            <Botao
              tipo="simples"
              onClick={() => {
                setF(null);
                setFalha('');
              }}
            >
              Voltar
            </Botao>
            {f.id && (
              <Botao
                tipo="perigo"
                className="ml-auto"
                onClick={() =>
                  confirm(`Apagar ${f.nome}?`) &&
                  enviar(() => api.enviar(`/painel/fornecedores/${f.id}`, undefined, 'DELETE'))
                }
              >
                Apagar contato
              </Botao>
            )}
          </div>
        </form>
      )}
    </Painel>
  );
}
