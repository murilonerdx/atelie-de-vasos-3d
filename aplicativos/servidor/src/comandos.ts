// Tarefas de manutenção: backup, restaurar e senha.
import { ambiente as a } from './ambiente.ts';
import { criarAuth, trocarSenha } from './auth.ts';
import { fazerBackup, restaurarBackup } from './backup.ts';
import { abrirBanco } from './banco/index.ts';

const [comando, ...args] = process.argv.slice(2);
if (comando === 'backup') {
  const { destino, pedidos } = await fazerBackup(a.pastaDados, a.pastaBackups);
  console.log(`Backup conferido em ${destino} (${pedidos} pedidos).`);
} else if (comando === 'restaurar' && args.length === 2) {
  const n = restaurarBackup(args[0] as string, args[1] as string);
  console.log(`Backup restaurado em ${args[1]} (${n} pedidos).`);
} else if (comando === 'senha' && (args[0]?.length ?? 0) >= 10) {
  const { db, sqlite } = abrirBanco(a.pastaDados);
  const email = await trocarSenha(criarAuth(db, a.pastaDados, a.url, true), db, args[0] as string);
  sqlite.close();
  console.log(`Senha trocada para a conta ${email}. Entre de novo em todos os aparelhos.`);
} else {
  console.log(`Use um destes comandos:
  npm run backup
  npm run restaurar -- <pasta do backup> <pasta nova>
  npm run senha -- <senha nova, com 10 caracteres ou mais>`);
  process.exitCode = 1;
}
