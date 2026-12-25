import { type ReactNode, useEffect, useRef } from 'react';
import { Navigate, NavLink, useLocation, useNavigate } from 'react-router';
import { create } from 'zustand';
import { api, type Loja, sessao } from '../api.ts';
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

sessao.aoVencer = () => useSessao.setState({ dono: false });

const LINK = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center px-1.5 underline-offset-8 sm:px-2 decoration-2 ${isActive ? 'underline font-semibold' : 'hover:underline'}`;

export function Cabecalho({ acoes }: { acoes?: ReactNode }) {
  const { loja, dono, carregar } = useSessao();
  const ir = useNavigate();
  const menu = useRef<HTMLDetailsElement>(null);
  const { pathname } = useLocation();
  // biome-ignore lint/correctness/useExhaustiveDependencies: fecha o menu ao trocar de tela
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [pathname]);
  const linksDono = (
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
      <NavLink to="/caixa" className={LINK}>
        Caixas
      </NavLink>
      <NavLink to="/painel/configuracoes" className={LINK}>
        Configurações
      </NavLink>
      <Botao
        tipo="simples"
        className="px-2!"
        onClick={async () => {
          await api.enviar('/auth/sign-out', {});
          await carregar();
          ir('/');
        }}
      >
        Sair
      </Botao>
    </>
  );
  return (
    <header className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-4 px-4 py-2 sm:px-6">
      <NavLink
        to="/"
        className="mr-auto inline-flex min-h-11 items-center font-titulo text-18 font-semibold"
      >
        {loja?.nome ?? 'Ateliê de Vasos'}
      </NavLink>
      {dono ? (
        <>
          <nav aria-label="Principal" className="hidden items-center gap-x-3 md:flex">
            {linksDono}
          </nav>
          <details ref={menu} className="relative md:hidden">
            <summary className="flex min-h-11 list-none items-center px-2 underline underline-offset-4">
              Menu
            </summary>
            <nav
              aria-label="Principal"
              className="absolute right-0 z-30 flex w-56 flex-col items-start rounded-painel bg-superficie p-3 shadow-flutua"
            >
              {linksDono}
            </nav>
          </details>
        </>
      ) : (
        <nav aria-label="Principal" className="flex items-center sm:gap-x-3">
          <NavLink to="/criar" className={LINK}>
            Criar vaso
          </NavLink>
          <NavLink to="/acompanhar" className={LINK}>
            Meu pedido
          </NavLink>
        </nav>
      )}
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
