import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as esquema from './esquema.ts';

export const NOME_BANCO = 'atelie.db';
const MIGRACOES = resolve(import.meta.dirname, '../../migracoes');

export function abrirBanco(pastaDados: string) {
  mkdirSync(pastaDados, { recursive: true });
  const sqlite = new Database(join(pastaDados, NOME_BANCO));
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema: esquema });
  migrate(db, { migrationsFolder: MIGRACOES });
  return { db, sqlite };
}
export type Banco = ReturnType<typeof abrirBanco>['db'];
/** Aceita o banco ou uma transação aberta. */
export type Conexao = Banco | Parameters<Parameters<Banco['transaction']>[0]>[0];
