import { lazy, StrictMode, Suspense, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router';
import { Carregando, Falha } from './componentes/basicos.tsx';
import { LimiteDeErro } from './componentes/limite.tsx';
import { SoDono, useSessao } from './componentes/moldura.tsx';
import { Acompanhar, BuscarPedido, NaoAchou, Pedir, Vitrine } from './paginas/Loja.tsx';
import './estilo.css';

const Editor = lazy(() => import('./paginas/Editor.tsx').then((m) => ({ default: m.Editor })));
const Caixa = lazy(() => import('./paginas/Caixa.tsx').then((m) => ({ default: m.Caixa })));
const Entrar = lazy(() => import('./paginas/Entrar.tsx').then((m) => ({ default: m.Entrar })));
const painel = () => import('./paginas/Painel.tsx');
const Hoje = lazy(() => painel().then((m) => ({ default: m.Hoje })));
const Pedidos = lazy(() => painel().then((m) => ({ default: m.Pedidos })));
const Pedido = lazy(() => painel().then((m) => ({ default: m.PedidoDoArtesao })));
const MeusVasos = lazy(() => painel().then((m) => ({ default: m.MeusVasos })));
const Configuracoes = lazy(() =>
  import('./paginas/Configuracoes.tsx').then((m) => ({ default: m.TelaConfiguracoes })),
);

function Rotas() {
  const { loja, erro, carregar } = useSessao();
  const { pathname } = useLocation();
  useEffect(() => {
    carregar();
  }, [carregar]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: volta ao topo a cada página
  useEffect(() => {
    scrollTo(0, 0);
  }, [pathname]);
  if (!loja)
    return erro ? (
      <main className="px-4">
        <Falha mensagem={erro} tentar={carregar} />
      </main>
    ) : (
      <Carregando />
    );
  return (
    <Suspense fallback={<Carregando />}>
      <Routes>
        <Route path="/" element={<Vitrine />} />
        <Route path="/criar" element={<Editor />} />
        <Route path="/caixa" element={<Caixa />} />
        <Route path="/pedir" element={<Pedir />} />
        <Route path="/acompanhar" element={<BuscarPedido />} />
        <Route path="/acompanhar/:codigo" element={<Acompanhar />} />
        <Route path="/entrar" element={<Entrar />} />
        {(
          [
            ['/painel', <Hoje key="h" />],
            ['/painel/pedidos', <Pedidos key="ps" />],
            ['/painel/pedidos/:id', <Pedido key="p" />],
            ['/painel/vasos', <MeusVasos key="v" />],
            ['/painel/configuracoes', <Configuracoes key="c" />],
          ] as const
        ).map(([caminho, tela]) => (
          <Route key={caminho} path={caminho} element={<SoDono>{tela}</SoDono>} />
        ))}
        <Route path="*" element={<NaoAchou />} />
      </Routes>
    </Suspense>
  );
}

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Elemento #raiz não encontrado');
createRoot(raiz).render(
  <StrictMode>
    <LimiteDeErro>
      <BrowserRouter>
        <Rotas />
      </BrowserRouter>
    </LimiteDeErro>
  </StrictMode>,
);
