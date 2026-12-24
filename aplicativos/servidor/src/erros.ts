/** Erro com uma frase que pode ser mostrada na tela. */
export class ErroDeUso extends Error {
  readonly codigo: number;
  readonly detalhes: unknown;
  constructor(mensagem: string, codigo = 400, detalhes?: unknown) {
    super(mensagem);
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}
export const naoEncontrado = (o: string) => new ErroDeUso(`${o} não encontrado.`, 404);
