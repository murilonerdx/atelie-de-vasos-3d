import { Component, type ReactNode } from 'react';
import { Botao } from './basicos.tsx';

/** Segura uma falha ao desenhar a tela, para a página nunca ficar em branco. */
export class LimiteDeErro extends Component<
  { children: ReactNode; reserva?: ReactNode },
  { falhou: boolean }
> {
  override state = { falhou: false };
  static getDerivedStateFromError() {
    return { falhou: true };
  }
  override render() {
    if (!this.state.falhou) return this.props.children;
    return (
      this.props.reserva ?? (
        <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-12" role="alert">
          <h1 className="text-28">Esta tela não abriu</h1>
          <p>O site pode ter sido atualizado agora. Seu vaso está guardado neste aparelho.</p>
          <Botao tipo="principal" onClick={() => location.reload()}>
            Atualizar a página
          </Botao>
        </main>
      )
    );
  }
}
