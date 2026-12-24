import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { api, ErroApi, mensagemDe, useBusca } from '../api.ts';
import { Aviso, Botao, CampoTexto, Carregando, Falha } from '../componentes/basicos.tsx';
import { Pagina, useSessao } from '../componentes/moldura.tsx';

export function Entrar() {
  const { dados, erro, buscar } = useBusca<{ pronta: boolean }>('/instalacao');
  const { dono, carregar } = useSessao();
  const ir = useNavigate();
  const [d, setD] = useState({ codigo: '', nome: '', email: '', senha: '' });
  const [falha, setFalha] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const campo = (k: keyof typeof d) => ({
    value: d[k],
    aoMudar: (v: string) => setD((a) => ({ ...a, [k]: v })),
    erro: erros[k],
    required: true,
  });
  if (dono) return <Navigate to="/painel" replace />;
  const primeiro = dados?.pronta === false;
  const enviar = async () => {
    setEnviando(true);
    setFalha('');
    setErros({});
    try {
      if (primeiro) await api.enviar('/instalacao', d);
      await api.enviar('/auth/sign-in/email', { email: d.email, password: d.senha });
      await carregar();
      ir('/painel');
    } catch (e) {
      if (e instanceof ErroApi) setErros(e.campos);
      setFalha(
        e instanceof ErroApi && e.codigo === 401 ? 'E-mail ou senha incorretos.' : mensagemDe(e),
      );
      setEnviando(false);
    }
  };
  return (
    <Pagina titulo={primeiro ? 'Criar a conta do ateliê' : 'Entrar no ateliê'}>
      {erro && <Falha mensagem={erro.message} tentar={buscar} />}
      {!dados && !erro && <Carregando />}
      {dados && (
        <form
          className="flex max-w-md flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
        >
          {primeiro && (
            <>
              <p>Só o dono do ateliê faz isto, uma única vez.</p>
              <CampoTexto
                rotulo="Código de instalação"
                {...campo('codigo')}
                autoComplete="off"
                ajuda="Aparece no terminal onde o programa foi aberto."
              />
              <CampoTexto rotulo="Seu nome" {...campo('nome')} autoComplete="name" />
            </>
          )}
          <CampoTexto rotulo="E-mail" type="email" {...campo('email')} autoComplete="username" />
          <CampoTexto
            rotulo="Senha"
            type="password"
            minLength={primeiro ? 10 : 1}
            {...campo('senha')}
            autoComplete={primeiro ? 'new-password' : 'current-password'}
            ajuda={primeiro ? 'Pelo menos 10 letras ou números.' : undefined}
          />
          {falha && <Aviso tipo="reprovado">{falha}</Aviso>}
          <Botao tipo="principal" type="submit" disabled={enviando} className="self-start">
            {enviando ? 'Entrando…' : primeiro ? 'Criar conta' : 'Entrar'}
          </Botao>
        </form>
      )}
    </Pagina>
  );
}
