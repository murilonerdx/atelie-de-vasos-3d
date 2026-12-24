// Abre o servidor e o site em desenvolvimento, e encerra os dois juntos.
import { spawn } from 'node:child_process';

const abrir = (args, env = {}) =>
  spawn(process.execPath, args, { stdio: 'inherit', env: { ...process.env, ...env } });
const filhos = [
  abrir(['--watch-path=aplicativos/servidor/src', 'aplicativos/servidor/src/index.ts'], {
    // O endereço que a pessoa abre no navegador é o do Vite.
    URL_PUBLICA: 'http://localhost:5173',
  }),
  abrir(['node_modules/vite/bin/vite.js', 'aplicativos/web']),
];
const encerrar = () => {
  for (const f of filhos) f.kill();
  process.exit();
};
for (const f of filhos) f.on('exit', encerrar);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, encerrar);
