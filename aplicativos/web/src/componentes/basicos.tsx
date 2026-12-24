import { type Conferencia, lerNumero, type Resultado } from '@atelie/contratos';
import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  useEffect,
  useId,
  useState,
} from 'react';
import { Link } from 'react-router';

const ESTILO_BOTAO = {
  principal: 'bg-acao text-white hover:bg-acao-escura font-semibold',
  comum: 'border border-campo bg-superficie hover:border-texto',
  simples: 'underline underline-offset-4 decoration-campo hover:decoration-texto',
  perigo:
    'border border-reprovado text-reprovado bg-superficie hover:bg-reprovado hover:text-white',
};
const BASE_BOTAO =
  'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-campo px-4 py-2 text-16 text-center disabled:opacity-50';
type TipoBotao = keyof typeof ESTILO_BOTAO;

export const Botao = ({
  tipo = 'comum',
  className = '',
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { tipo?: TipoBotao }) => (
  <button type="button" className={`${BASE_BOTAO} ${ESTILO_BOTAO[tipo]} ${className}`} {...p} />
);
export const BotaoLink = ({
  para,
  tipo = 'comum',
  className = '',
  children,
}: {
  para: string;
  tipo?: TipoBotao;
  className?: string;
  children: ReactNode;
}) => {
  const estilo = `${BASE_BOTAO} ${ESTILO_BOTAO[tipo]} ${className}`;
  return /^https?:/.test(para) ? (
    <a href={para} target="_blank" rel="noreferrer" className={estilo}>
      {children}
    </a>
  ) : (
    <Link to={para} className={estilo}>
      {children}
    </Link>
  );
};

const TRACOS = {
  aprovado: 'M4 12.5l5 5L20 6.500',
  atencao: 'M12 4v10M12 18.500v.5',
  reprovado: 'M6 6l12 12M18 6L6 18',
  desfazer: 'M9 7H15a5 5 0 0 1 0 10H8M9 7l3-3M9 7l3 3',
  refazer: 'M15 7H9a5 5 0 0 0 0 10h7M15 7l-3-3M15 7l-3 3',
  voltar: 'M14 5l-7 7 7 7',
  seta: 'M9 6l6 6-6 6',
} as const;
export const Icone = ({ nome, tamanho = 20 }: { nome: keyof typeof TRACOS; tamanho?: number }) => (
  <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d={TRACOS[nome]}
      stroke="currentColor"
      strokeWidth="2.400"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const COR_RESULTADO: Record<Resultado, string> = {
  aprovado: 'text-aprovado',
  atencao: 'text-atencao',
  reprovado: 'text-reprovado',
};
export const Selo = ({ resultado, children }: { resultado: Resultado; children: ReactNode }) => (
  <span className={`inline-flex items-center gap-1.5 font-semibold ${COR_RESULTADO[resultado]}`}>
    <Icone nome={resultado} />
    <span>{children}</span>
  </span>
);

export const Painel = ({ className = '', ...p }: { className?: string; children: ReactNode }) => (
  <section className={`rounded-painel bg-superficie p-4 sm:p-6 ${className}`} {...p} />
);

export const Aviso = ({
  tipo = 'atencao',
  children,
}: {
  tipo?: Resultado;
  children: ReactNode;
}) => (
  <div
    role={tipo === 'reprovado' ? 'alert' : 'status'}
    className={`flex items-start gap-2 rounded-campo border border-current bg-superficie p-3 ${COR_RESULTADO[tipo]}`}
  >
    <span className="mt-0.5 shrink-0">
      <Icone nome={tipo} />
    </span>
    <div className="text-texto">{children}</div>
  </div>
);

export const Carregando = ({ texto = 'Carregando…' }: { texto?: string }) => (
  <p role="status" className="py-12 text-center text-18 text-suave">
    {texto}
  </p>
);

export const Falha = ({ mensagem, tentar }: { mensagem: string; tentar?: () => void }) => (
  <div className="mx-auto flex max-w-md flex-col items-start gap-4 py-8">
    <Aviso tipo="reprovado">{mensagem}</Aviso>
    {tentar && <Botao onClick={tentar}>Tentar de novo</Botao>}
  </div>
);

export const CAMPO =
  'min-h-11 w-full rounded-campo border border-campo bg-superficie px-3 py-2 text-16 aria-invalid:border-reprovado';

export function Campo({
  rotulo,
  erro,
  ajuda,
  aviso,
  children,
}: {
  rotulo: string;
  erro?: string | undefined;
  ajuda?: ReactNode;
  aviso?: string | undefined;
  children: (p: {
    id: string;
    className: string;
    'aria-invalid': boolean;
    'aria-describedby': string;
  }) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {rotulo}
      </label>
      {children({ id, className: CAMPO, 'aria-invalid': !!erro, 'aria-describedby': `${id}-d` })}
      <div id={`${id}-d`} className="text-14">
        {erro && <p className="font-semibold text-reprovado">{erro}</p>}
        {aviso && <p className="font-semibold text-atencao">{aviso}</p>}
        {ajuda && <p className="text-suave">{ajuda}</p>}
      </div>
    </div>
  );
}

export const CampoTexto = ({
  rotulo,
  erro,
  ajuda,
  aviso,
  aoMudar,
  ...p
}: {
  rotulo: string;
  erro?: string | undefined;
  ajuda?: ReactNode;
  aviso?: string | undefined;
  aoMudar: (v: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'>) => (
  <Campo rotulo={rotulo} erro={erro} ajuda={ajuda} aviso={aviso}>
    {(c) => <input {...c} {...p} onChange={(e) => aoMudar(e.target.value)} />}
  </Campo>
);

const paraTexto = (v: number, casas: number) =>
  casas ? v.toFixed(casas).replace('.', ',') : String(v).replace('.', ',');

/** Número digitado com vírgula. `escala` 100 guarda reais como centavos inteiros. */
export function CampoNumero({
  rotulo,
  valor,
  aoMudar,
  escala = 1,
  prefixo,
  sufixo,
  ...p
}: {
  rotulo: string;
  valor: number;
  aoMudar: (v: number) => void;
  escala?: 1 | 100;
  prefixo?: string;
  sufixo?: string;
  aviso?: string | undefined;
  erro?: string | undefined;
  ajuda?: ReactNode;
  disabled?: boolean;
}) {
  const casas = escala === 100 ? 2 : 0;
  const [texto, mudar] = useState(() => paraTexto(valor / escala, casas));
  const [ruim, setRuim] = useState(false);
  const { aviso, ajuda, disabled } = p;
  useEffect(() => {
    mudar((t) => {
      const n = lerNumero(t);
      return n !== null && Math.round(n * escala * 100) / 100 === valor
        ? t
        : paraTexto(valor / escala, casas);
    });
  }, [valor, escala, casas]);
  return (
    <Campo
      rotulo={rotulo}
      aviso={aviso}
      ajuda={ajuda}
      erro={ruim ? 'Escreva só números. Exemplo: 24,50' : p.erro}
    >
      {(c) => (
        <div className="flex items-center gap-2">
          {prefixo && <span className="text-suave">{prefixo}</span>}
          <input
            {...c}
            disabled={disabled}
            inputMode="decimal"
            data-ruim={ruim || undefined}
            value={texto}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const t = e.target.value;
              mudar(t);
              const n = lerNumero(t);
              setRuim(n === null);
              if (n !== null) aoMudar(escala === 100 ? Math.round(n * 100) : n);
            }}
            onBlur={() => !ruim && mudar(paraTexto(valor / escala, casas))}
          />
          {sufixo && <span className="shrink-0 text-suave">{sufixo}</span>}
        </div>
      )}
    </Campo>
  );
}

export const TITULO_RESULTADO: Record<Resultado, string> = {
  aprovado: 'Pronto para imprimir',
  atencao: 'Pode imprimir, com atenção',
  reprovado: 'Precisa de ajuste',
};

/** Só os problemas, do mais grave ao mais leve. */
export const problemas = (c: Conferencia) =>
  c
    .filter((i) => i.resultado !== 'aprovado')
    .sort((a, b) => (a.resultado === b.resultado ? 0 : a.resultado === 'reprovado' ? -1 : 1));
