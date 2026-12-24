import { ambiente as a } from './ambiente.ts';
import { criarApp } from './app.ts';
import { agendarBackup } from './backup.ts';
import { criarOllama } from './ia/modelo.ts';

const { app, codigoInstalacao, precisaInstalar } = await criarApp({
  pastaDados: a.pastaDados,
  pastaBackups: a.pastaBackups,
  url: a.url,
  site: a.site,
  atrasDeProxy: a.atrasDeProxy,
  modelo: a.comOllama ? criarOllama() : null,
  registrar: true,
});
await app.listen({ port: a.porta, host: a.endereco });
agendarBackup(a.pastaDados, a.pastaBackups);

console.log(`Ateliê de Vasos aberto em ${a.url}`);
if (precisaInstalar)
  console.log(`Primeiro acesso: abra ${a.url}/entrar e use o código ${codigoInstalacao}`);

for (const sinal of ['SIGINT', 'SIGTERM'] as const)
  process.on(sinal, () => app.close().then(() => process.exit(0)));
