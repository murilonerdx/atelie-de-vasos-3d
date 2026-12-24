import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { NOME_BANCO } from './banco/index.ts';

const DIAS_GUARDADOS = 14;

/** Data no horário de Brasília, para o nome da pasta bater com o dia do ateliê. */
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

function conferirBanco(arquivo: string) {
  const b = new Database(arquivo, { readonly: true });
  try {
    const r = b.pragma('integrity_check', { simple: true });
    if (r !== 'ok') throw new Error(`Banco com defeito: ${r}`);
    return (b.prepare('select count(*) as n from pedidos').get() as { n: number }).n;
  } finally {
    b.close();
  }
}

/** Copia o banco em uso com segurança, mais os pacotes e o segredo do login. */
export async function fazerBackup(pastaDados: string, pastaBackups: string, nome = hoje()) {
  const destino = join(pastaBackups, nome);
  mkdirSync(destino, { recursive: true });
  const banco = new Database(join(pastaDados, NOME_BANCO), { readonly: true });
  try {
    await banco.backup(join(destino, NOME_BANCO));
  } finally {
    banco.close();
  }
  for (const extra of ['pacotes', 'segredo-login'])
    if (existsSync(join(pastaDados, extra)))
      cpSync(join(pastaDados, extra), join(destino, extra), { recursive: true });
  const pedidos = conferirBanco(join(destino, NOME_BANCO));
  const diarios = readdirSync(pastaBackups)
    .filter((n) => /^\d{4}-\d{2}-\d{2}$/.test(n))
    .sort();
  for (const velho of diarios.slice(0, -DIAS_GUARDADOS))
    rmSync(join(pastaBackups, velho), { recursive: true });
  return { destino, pedidos };
}

/** Só restaura em pasta vazia: nunca escreve por cima de dados existentes. */
export function restaurarBackup(origem: string, destino: string) {
  if (!existsSync(join(origem, NOME_BANCO))) throw new Error(`Não há backup em ${resolve(origem)}`);
  if (existsSync(destino) && readdirSync(destino).length > 0)
    throw new Error(
      `A pasta ${resolve(destino)} não está vazia. Escolha outra ou renomeie a atual.`,
    );
  cpSync(origem, destino, { recursive: true });
  return conferirBanco(join(destino, NOME_BANCO));
}

export function agendarBackup(pastaDados: string, pastaBackups: string) {
  const rodar = () => {
    if (existsSync(join(pastaBackups, hoje(), NOME_BANCO))) return;
    fazerBackup(pastaDados, pastaBackups).catch((e) => console.error('Backup falhou:', e));
  };
  rodar();
  return setInterval(rodar, 60 * 60 * 1000).unref();
}
