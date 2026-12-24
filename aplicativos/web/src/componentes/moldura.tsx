import { type ReactNode, useEffect } from 'react';
import { Navigate, NavLink, useNavigate } from 'react-router';
import { create } from 'zustand';
import { api, type Loja } from '../api.ts';
import { Botao, Carregando, Falha } from './basicos.tsx';

interface Sessao {
  loja: Loja | null;
  erro: string;
  /** `null` enquanto não sabemos se há alguém logado. */
  dono: boolean | null;
  carregar: () => Promise<void>;
}
export const useSessao = create<Sessao>((set) => ({
  loja: null,
  erro: '',
  dono: null,
  carregar: async () => {
    try {
      const [loja, sessao] = await Promise.all([
        api.ler<Loja>('/loja'),
        api.ler<{ user?: object } | null>('/auth/get-session').catch(() => null),
      ]);
      set({ loja, dono: !!sessao?.user, erro: '' });
    } catch (e) {
      set({ erro: (e as Error).message });
    }
  },
}));

const LINK = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center px-2 underline-offset-8 decoration-2 ${isActive ? 'underline font-semibold' : 'hover:underline'}`;

export function Cabecalho({ acoes }: { acoes?: ReactNode }) {
  const { loja, dono, carregar } = useSessao();
  const ir = useNavigate();
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
      <NavLink
        to="/"
        className="mr-auto inline-flex min-h-11 items-center font-titulo text-18 font-semibold"
      >
        {loja?.nome ?? 'Ateliê de Vasos'}
      </NavLink>
      <nav aria-label="Principal" className="flex flex-wrap items-center gap-x-1 sm:gap-x-3">
        {dono ? (
          <>
            <NavLink to="/painel" end className={LINK}>
              Hoje
            </NavLink>
            <NavLink to="/painel/pedidos" className={LINK}>
              Pedidos
            </NavLink>
            <NavLink to="/painel/vasos" className={LINK}>
              Meus vasos
            </NavLink>
            <NavLink to="/painel/configuracoes" className={LINK}>
              Configurações
            </NavLink>
            <Botao
              tipo="simples"
              onClick={async () => {
                await api.enviar('/auth/sign-out', {});
                await carregar();
                ir('/');
              }}
            >
              Sair
            </Botao>
          </>
        ) : (
          <>
            <NavLink to="/criar" className={LINK}>
              Criar vaso
            </NavLink>
            <NavLink to="/acompanhar" className={LINK}>
              Meu pedido
            </NavLink>
          </>
        )}
      </nav>
      {acoes}
    </header>
  );
}

export function Pagina({
  titulo,
  children,
  larga = false,
}: {
  titulo: string;
  children: ReactNode;
  larga?: boolean;
}) {
  const nome = useSessao((s) => s.loja?.nome);
  useEffect(() => {
    document.title = `${titulo} | ${nome ?? 'Ateliê de Vasos'}`;
  }, [titulo, nome]);
  return (
    <>
      <Cabecalho />
      <main
        className={`mx-auto flex w-full flex-col gap-6 px-4 pt-4 pb-16 sm:px-6 ${larga ? 'max-w-6xl' : 'max-w-3xl'}`}
      >
        <h1 className="text-28 sm:text-40">{titulo}</h1>
        {children}
      </main>
    </>
  );
}

export function SoDono({ children }: { children: ReactNode }) {
  const { dono, erro, carregar } = useSessao();
  if (erro) return <Falha mensagem={erro} tentar={carregar} />;
  if (dono === null) return <Carregando />;
  return dono ? children : <Navigate to="/entrar" replace />;
}
