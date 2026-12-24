// Stop: não deixa encerrar com o projeto quebrado. Tenta uma vez por rodada, para não entrar em laço.
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
const raiz = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
if (JSON.parse(readFileSync(0, 'utf8')).stop_hook_active) process.exit(0);
const pkg = join(raiz, 'package.json');
if (!existsSync(pkg) || !existsSync(join(raiz, 'node_modules'))) process.exit(0);
if (!JSON.parse(readFileSync(pkg, 'utf8')).scripts?.verificar) process.exit(0);
const git = spawnSync('git', ['status', '--porcelain'], { cwd: raiz, encoding: 'utf8' });
if (git.status === 0 && !git.stdout.trim()) process.exit(0); // nada mudou
const r = spawnSync('npm run --silent verificar', { cwd: raiz, encoding: 'utf8', shell: true });
if (r.status) {
  console.error('A verificação falhou. Corrija, ou diga ao usuário o que ficou pendente:\n' + ((r.stdout ?? '') + (r.stderr ?? '')).slice(-4000));
  process.exit(2);
}
