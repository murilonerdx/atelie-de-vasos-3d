// PostToolUse: formata o arquivo editado e, se for geometria, roda os testes de impressão.
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
const raiz = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const arquivo = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path ?? '';
const falhar = r => { console.error(((r.stdout ?? '') + (r.stderr ?? '')).slice(-4000)); process.exit(2); };

const biome = join(raiz, 'node_modules', '@biomejs', 'biome', 'bin', 'biome');
if (/\.(tsx?|mjs|json|css)$/.test(arquivo) && existsSync(biome)) {
  const r = spawnSync(process.execPath, [biome, 'check', '--write', '--no-errors-on-unmatched', arquivo], { cwd: raiz, encoding: 'utf8' });
  if (r.status) falhar(r);
}
if (arquivo.replaceAll('\\', '/').includes('/pacotes/nucleo/') && existsSync(join(raiz, 'node_modules'))) {
  const r = spawnSync('npm run --silent test:geometria', { cwd: raiz, encoding: 'utf8', shell: true });
  if (r.status) falhar(r);
}
