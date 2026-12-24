// SessionStart: devolve o estado do projeto para a sessão retomar de onde parou.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const estado = join(process.env.CLAUDE_PROJECT_DIR ?? process.cwd(), 'docs', 'ESTADO.md');
if (existsSync(estado)) console.log('Estado atual do projeto:\n' + readFileSync(estado, 'utf8').slice(0, 4000));
