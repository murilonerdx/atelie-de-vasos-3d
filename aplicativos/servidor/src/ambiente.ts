import { resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '../../..');
const porta = Number(process.env.PORTA ?? 3000);

export const ambiente = {
  porta,
  endereco: process.env.ENDERECO ?? '127.0.0.1',
  url: (process.env.URL_PUBLICA ?? `http://localhost:${porta}`).replace(/\/$/, ''),
  pastaDados: resolve(process.env.PASTA_DADOS ?? `${RAIZ}/dados`),
  pastaBackups: resolve(process.env.PASTA_BACKUPS ?? `${RAIZ}/backups`),
  site: resolve(RAIZ, 'aplicativos/web/dist'),
  atrasDeProxy: process.env.ATRAS_DE_PROXY === '1',
  /** IA local só quando a pessoa liga: ela pesa muito em computador comum. */
  comOllama: !!process.env.OLLAMA_URL,
};
