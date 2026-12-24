import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { criarApp } from '../src/app.ts';
import type { Modelo } from '../src/ia/modelo.ts';

export const pastaTemporaria = () => mkdtempSync(join(tmpdir(), 'atelie-teste-'));
export const apagar = (p: string) => rmSync(p, { recursive: true, force: true, maxRetries: 5 });

export async function abrirLoja(modelo: Modelo | null = null) {
  const pasta = pastaTemporaria();
  const url = 'http://localhost:3000';
  const loja = await criarApp({ pastaDados: pasta, url, modelo, limitarAcessos: false });
  let cookie = '';
  const pedir = async (metodo: string, caminho: string, corpo?: unknown) => {
    const r = await loja.app.inject({
      method: metodo as 'GET',
      url: caminho,
      headers: { origin: url, ...(cookie ? { cookie } : {}) },
      ...(corpo === undefined ? {} : { payload: corpo as object }),
    });
    const json = r.headers['content-type']?.toString().includes('json') ? r.json() : null;
    return { codigo: r.statusCode, corpo: json, bruto: r.rawPayload, cabecalhos: r.headers };
  };
  const entrar = async () => {
    const conta = { email: 'dono@exemplo.test', senha: 'senha-de-teste-1' };
    await pedir('POST', '/api/instalacao', {
      codigo: loja.codigoInstalacao,
      nome: 'Dono de Teste',
      ...conta,
    });
    const r = await pedir('POST', '/api/auth/sign-in/email', {
      email: conta.email,
      password: conta.senha,
    });
    const c = r.cabecalhos['set-cookie'];
    cookie = (Array.isArray(c) ? c : [c ?? '']).map((x) => x.split(';')[0]).join('; ');
    return r;
  };
  return {
    ...loja,
    pasta,
    pedir,
    entrar,
    sair: () => {
      cookie = '';
    },
    fechar: async () => {
      await loja.app.close();
      apagar(pasta);
    },
  };
}
