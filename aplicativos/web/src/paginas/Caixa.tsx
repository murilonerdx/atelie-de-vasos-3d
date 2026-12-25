import {
  esquemaCaixa,
  lerTamanho,
  PAPELOES,
  type PedidoDeCaixa,
  TIPOS_DE_CAIXA,
  type TipoDeCaixa,
} from '@atelie/contratos';
import { calcularCaixa, type Molde, svgDaCaixa } from '@atelie/nucleo';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api, mensagemDe } from '../api.ts';
import { Aviso, Botao, Campo, CampoNumero, CampoTexto } from '../componentes/basicos.tsx';
import { LimiteDeErro } from '../componentes/limite.tsx';
import { Pagina } from '../componentes/moldura.tsx';

const CenaCaixa = lazy(() => import('../editor/CenaCaixa.tsx'));

const PROTECAO = {
  '5': 'Justa, só papel de seda',
  '15': 'Plástico-bolha, uma volta',
  '30': 'Bem protegida, para os Correios',
} as const;
const cm = (mm: number) => (mm / 10).toFixed(1).replace('.', ',');
const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Papelão aberto com as medidas que a pessoa precisa para riscar à mão. */
function DesenhoDoMolde({ molde }: { molde: Molde }) {
  const { larguraMm: W, alturaMm: H, cortes, dobras, paineis } = molde;
  const letra = Math.max(W, H) / 48;
  const traco = Math.max(W, H) / 380;
  const d = (lista: Molde['cortes']) =>
    lista.map(([a, b]) => `M${a[0]} ${H - a[1]}L${b[0]} ${H - b[1]}`).join('');
  return (
    <svg
      viewBox={`${-letra} ${-letra} ${W + 2 * letra} ${H + 2 * letra}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Papelão aberto de ${cm(W)} por ${cm(H)} centímetros`}
    >
      {paineis.map((p) => (
        <polygon
          key={p.id}
          points={p.contorno.map(([x, y]) => `${x},${H - y}`).join(' ')}
          fill={p.cola ? '#b8905f' : '#ecd3ae'}
        />
      ))}
      <path d={d(cortes)} stroke="#16302a" strokeWidth={traco * 1.4} fill="none" />
      <path
        d={d(dobras)}
        stroke="#0a4fd6"
        strokeWidth={traco * 1.4}
        strokeDasharray={`${traco * 6} ${traco * 4}`}
        fill="none"
      />
      {paineis.map((p) => {
        const xs = p.contorno.map((q) => q[0]);
        const ys = p.contorno.map((q) => q[1]);
        const [x0, x1, y0, y1] = [
          Math.min(...xs),
          Math.max(...xs),
          Math.min(...ys),
          Math.max(...ys),
        ];
        const [l, a] = [x1 - x0, y1 - y0];
        const texto = `${cm(l)} × ${cm(a)}`;
        const largo = texto.length * letra * 0.55;
        const emPe = largo > l && largo < a;
        if ((largo > l && !emPe) || Math.min(l, a) < letra * 1.2) return null;
        const [x, y] = [(x0 + x1) / 2, H - (y0 + y1) / 2];
        return (
          <text
            key={p.id}
            x={x}
            y={y}
            fontSize={letra}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#16302a"
            transform={emPe ? `rotate(-90 ${x} ${y})` : undefined}
          >
            {texto}
          </text>
        );
      })}
    </svg>
  );
}

export function Caixa() {
  const [busca] = useSearchParams();
  const inicial = (nome: string, padrao: number) => Number(busca.get(nome)) || padrao;
  const [p, setP] = useState<PedidoDeCaixa>({
    tipo: 'abas',
    larguraMm: inicial('l', 120),
    profundidadeMm: inicial('p', 120),
    alturaMm: inicial('a', 120),
    folgaMm: 15,
    papelaoMm: 3,
  });
  const [frase, setFrase] = useState('');
  const [fechada, setFechada] = useState(0.62);
  const [tocando, setTocando] = useState(false);
  const [erro, setErro] = useState('');
  const [baixando, setBaixando] = useState(false);
  const mudar = (x: Partial<PedidoDeCaixa>) => setP((antes) => ({ ...antes, ...x }));

  const lido = useMemo(() => esquemaCaixa.safeParse(p), [p]);
  const molde = useMemo(() => (lido.success ? calcularCaixa(lido.data) : null), [lido]);
  const erros = Object.fromEntries(
    lido.success ? [] : lido.error.issues.map((i) => [String(i.path[0]), i.message]),
  );

  useEffect(() => {
    if (!tocando) return;
    let quadro = 0;
    const inicio = performance.now();
    const andar = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / 4500);
      setFechada(t);
      if (t < 1) quadro = requestAnimationFrame(andar);
      else setTocando(false);
    };
    quadro = requestAnimationFrame(andar);
    return () => cancelAnimationFrame(quadro);
  }, [tocando]);

  const falar = (texto: string) => {
    setFrase(texto);
    const t = lerTamanho(texto);
    if (t) mudar(t);
  };
  const baixarPdf = async () => {
    setBaixando(true);
    setErro('');
    try {
      await api.baixar('/caixa/molde.pdf', p);
    } catch (e) {
      setErro(mensagemDe(e));
    }
    setBaixando(false);
  };
  const baixarCorte = () => {
    if (!molde) return;
    const url = URL.createObjectURL(new Blob([svgDaCaixa(molde)], { type: 'image/svg+xml' }));
    Object.assign(document.createElement('a'), { href: url, download: 'caixa-corte.svg' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const medida = (campo: 'larguraMm' | 'profundidadeMm' | 'alturaMm', rotulo: string) => (
    <CampoNumero
      rotulo={rotulo}
      valor={Math.round(p[campo]) / 10}
      sufixo="cm"
      erro={erros[campo]}
      aoMudar={(v) => mudar({ [campo]: v * 10 })}
    />
  );
  const lista = (
    rotulo: string,
    valor: string,
    opcoes: Record<string, string>,
    aoMudar: (v: string) => void,
  ) => (
    <Campo rotulo={rotulo}>
      {(c) => (
        <select {...c} value={valor} onChange={(e) => aoMudar(e.target.value)}>
          {Object.entries(opcoes)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([v, nome]) => (
              <option key={v} value={v}>
                {nome}
              </option>
            ))}
        </select>
      )}
    </Campo>
  );

  return (
    <Pagina titulo="Caixa sob medida" larga>
      <div className="grid gap-8 min-[900px]:grid-cols-[24rem_1fr]">
        <section aria-label="Medidas" className="flex flex-col gap-4">
          <CampoTexto
            rotulo="Qual é o tamanho do vaso?"
            value={frase}
            placeholder="Exemplo: 12 por 15 cm"
            aoMudar={falar}
            aviso={
              frase.trim().length > 5 && !lerTamanho(frase)
                ? 'Diga a largura e a altura. Exemplo: 12 por 15 cm'
                : undefined
            }
          />
          <div className="grid grid-cols-2 gap-3">
            {medida('larguraMm', 'Largura')}
            {medida('profundidadeMm', 'Profundidade')}
            {medida('alturaMm', 'Altura')}
          </div>
          {lista('Tipo de caixa', p.tipo, TIPOS_DE_CAIXA, (v) => mudar({ tipo: v as TipoDeCaixa }))}
          {lista('Proteção em volta', String(p.folgaMm), PROTECAO, (v) =>
            mudar({ folgaMm: Number(v) }),
          )}
          {lista('Papelão', String(p.papelaoMm), PAPELOES, (v) => mudar({ papelaoMm: Number(v) }))}
        </section>

        {molde && (
          <section aria-label="Sua caixa" className="flex min-w-0 flex-col gap-4">
            <div className="h-80 rounded-painel bg-fundo sm:h-96">
              <LimiteDeErro
                reserva={
                  <p className="p-6 text-suave">
                    Este aparelho não mostra 3D. O molde abaixo funciona igual.
                  </p>
                }
              >
                <Suspense fallback={null}>
                  <CenaCaixa molde={molde} fechada={fechada} vaso={p} />
                </Suspense>
              </LimiteDeErro>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Botao
                disabled={tocando}
                onClick={() => (semMovimento() ? setFechada(1) : setTocando(true))}
              >
                Ver dobrando
              </Botao>
              <label className="flex min-w-48 flex-1 items-center gap-3">
                <span>Aberta</span>
                <input
                  type="range"
                  aria-label="Fechar a caixa"
                  min={0}
                  max={100}
                  value={Math.round(fechada * 100)}
                  onChange={(e) => {
                    setTocando(false);
                    setFechada(Number(e.target.value) / 100);
                  }}
                  className="min-h-11 flex-1"
                />
                <span>Fechada</span>
              </label>
            </div>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
              {(
                [
                  ['Espaço de dentro', molde.dentro],
                  ['Caixa fechada', molde.fora],
                ] as const
              ).map(([nome, m]) => (
                <div key={nome}>
                  <dt className="text-14 text-suave">{nome}</dt>
                  <dd className="font-semibold">
                    {cm(m.larguraMm)} × {cm(m.profundidadeMm)} × {cm(m.alturaMm)} cm
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-14 text-suave">Papelão necessário</dt>
                <dd className="font-semibold">
                  {cm(molde.larguraMm)} × {cm(molde.alturaMm)} cm
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-3">
              <Botao tipo="principal" onClick={baixarPdf} disabled={baixando}>
                {baixando ? 'Preparando…' : 'Baixar molde para imprimir'}
              </Botao>
              <Botao onClick={baixarCorte}>Baixar para máquina de corte</Botao>
            </div>
            {erro && <Aviso tipo="reprovado">{erro}</Aviso>}
            <p className="text-14 text-suave">
              Imprima em 100%, sem ajustar à página. Faça uma caixa de teste antes de cortar várias.
            </p>
            <h2 className="text-22">Papelão aberto</h2>
            <p>Corte nas linhas escuras e dobre nas azuis. As medidas estão em centímetros.</p>
            <DesenhoDoMolde molde={molde} />
          </section>
        )}
      </div>
    </Pagina>
  );
}
