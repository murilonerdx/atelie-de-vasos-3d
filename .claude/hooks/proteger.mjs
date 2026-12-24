// PreToolUse: barra acidentes comuns. Código de saída 2 bloqueia e explica o motivo.
import { readFileSync } from 'node:fs';
const { tool_name, tool_input = {} } = JSON.parse(readFileSync(0, 'utf8'));
const barrar = motivo => { console.error('Bloqueado: ' + motivo); process.exit(2); };

if (tool_name === 'Bash' || tool_name === 'PowerShell') {
  const c = tool_input.command ?? '';
  if (/\b(Remove-Item|ri|rd|rmdir|del|rm)\b(?=[^;|\n]*\s-r\w*)(?=[^;|\n]*\s-fo\w*)/i.test(c)) barrar('Remove-Item recursivo e forçado. Apague arquivos pelo nome.');
  if (/\brm\s+(-\w*r\w*f|-\w*f\w*r|-r\s+-f|-f\s+-r)/.test(c)) barrar('rm recursivo e forçado. Apague arquivos pelo nome.');
  if (/\bgit\s+push\b.*(--force\b|\s-f\b)/.test(c)) barrar('git push forçado.');
  if (/\bgit\s+(reset\s+--hard|clean\s+-\w*f)/.test(c)) barrar('descarta trabalho não salvo. Peça ao usuário.');
} else {
  const f = (tool_input.file_path ?? '').replaceAll('\\', '/');
  if (/(^|\/)\.env(\.(?!example$)[^/]*)?$/.test(f)) barrar('.env guarda segredos. Edite .env.example.');
  if (f.includes('/testes/referencia/')) barrar('peças de referência aprovadas só mudam com autorização do usuário.');
}
