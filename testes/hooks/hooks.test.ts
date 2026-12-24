// Roda os hooks de verdade, em projetos temporários, com entradas de exemplo.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

const pasta = resolve(import.meta.dirname, '../../.claude/hooks');
let raiz = '';
beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'atelie-hook-'));
});
afterEach(() => rmSync(raiz, { recursive: true, force: true }));

const criar = (caminho: string, texto: string) => {
  mkdirSync(dirname(join(raiz, caminho)), { recursive: true });
  writeFileSync(join(raiz, caminho), texto);
};
const rodar = (hook: string, entrada: object = {}) => {
  const r = spawnSync(process.execPath, [join(pasta, `${hook}.mjs`)], {
    input: JSON.stringify(entrada),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: raiz },
  });
  return { codigo: r.status, saida: r.stdout, erro: r.stderr };
};
const roteiro = (codigo: number) =>
  criar('roteiro.cjs', `console.log('saida do roteiro'); process.exit(${codigo});`);
/** Projeto falso cujo comando `nome` termina com o código dado. */
const projeto = (nome: string, codigo: number) => {
  criar('package.json', JSON.stringify({ scripts: { [nome]: 'node roteiro.cjs' } }));
  mkdirSync(join(raiz, 'node_modules'));
  roteiro(codigo);
};

describe('contexto', () => {
  test('mostra o estado e fica quieto se ele não existe', () => {
    expect(rodar('contexto')).toMatchObject({ codigo: 0, saida: '' });
    criar('docs/ESTADO.md', 'Fase 0');
    expect(rodar('contexto').saida).toContain('Fase 0');
  });
});

describe('proteger', () => {
  const bash = (command: string) =>
    rodar('proteger', { tool_name: 'Bash', tool_input: { command } });
  const editar = (file_path: string) =>
    rodar('proteger', { tool_name: 'Edit', tool_input: { file_path } });

  test.each([
    'rm -rf dist',
    'rm -fr dist',
    'rm -r -f dist',
    'git push --force',
    'git push origin main -f',
    'git reset --hard HEAD~1',
    'git clean -fd',
  ])('barra "%s"', (comando) => {
    const r = bash(comando);
    expect(r.codigo).toBe(2);
    expect(r.erro).toContain('Bloqueado');
  });

  test.each(['rm dist/a.js', 'git push origin main', 'git reset HEAD a.ts', 'npm run verificar'])(
    'deixa passar "%s"',
    (comando) => expect(bash(comando).codigo).toBe(0),
  );

  test.each(['D:\\p\\.env', '/p/.env.local', 'D:\\p\\testes\\referencia\\ondas.json'])(
    'barra a edição de %s',
    (arquivo) => expect(editar(arquivo).codigo).toBe(2),
  );

  test.each([
    ['Remove-Item -Recurse -Force dist', 2],
    ['Remove-Item dist -Force -Recurse', 2],
    ['git push --force', 2],
    ['Remove-Item dist/a.js -Force', 0],
    ['Get-ChildItem -Recurse', 0],
  ])('PowerShell "%s" sai com %i', (command, codigo) => {
    const r = rodar('proteger', { tool_name: 'PowerShell', tool_input: { command } });
    expect(r.codigo).toBe(codigo);
  });

  test.each(['/p/.env.example', '/p/testes/telas/inicio.spec.ts'])('deixa editar %s', (arquivo) =>
    expect(editar(arquivo).codigo).toBe(0),
  );
});

describe('conferir', () => {
  const editou = (caminho: string) =>
    rodar('conferir', { tool_input: { file_path: join(raiz, caminho) } });

  test('mexer no núcleo roda os testes de geometria', () => {
    projeto('test:geometria', 1);
    const r = editou('pacotes/nucleo/src/vaso.ts');
    expect(r.codigo).toBe(2);
    expect(r.erro).toContain('saida do roteiro');
  });

  test('passa se a geometria passa e ignora outras pastas', () => {
    projeto('test:geometria', 0);
    expect(editou('pacotes/nucleo/src/vaso.ts').codigo).toBe(0);
    roteiro(1);
    expect(editou('aplicativos/web/src/a.ts').codigo).toBe(0);
  });
});

describe('encerrar', () => {
  test('segura a sessão se a verificação falha', () => {
    projeto('verificar', 1);
    const r = rodar('encerrar', { stop_hook_active: false });
    expect(r.codigo).toBe(2);
    expect(r.erro).toContain('A verificação falhou');
  });

  test('libera se passa, se já tentou uma vez ou se não há projeto', () => {
    expect(rodar('encerrar').codigo).toBe(0);
    projeto('verificar', 1);
    expect(rodar('encerrar', { stop_hook_active: true }).codigo).toBe(0);
    roteiro(0);
    expect(rodar('encerrar').codigo).toBe(0);
  });
});
