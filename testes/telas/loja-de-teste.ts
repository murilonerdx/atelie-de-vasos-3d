// Abre o programa inteiro na porta 3100, com dados de teste que somem ao fechar.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { criarApp } from '../../aplicativos/servidor/src/app.ts';
import { criarDono } from '../../aplicativos/servidor/src/auth.ts';
import { vasos } from '../../aplicativos/servidor/src/banco/esquema.ts';
import { salvarConfiguracoes } from '../../aplicativos/servidor/src/servicos/configuracoes.ts';
import { hashVaso } from '../../aplicativos/servidor/src/servicos/geometria.ts';
import {
  CONFIGURACOES,
  esquemaVaso,
  VERSAO_ESQUEMA_VASO,
} from '../../pacotes/contratos/src/index.ts';
import { DONO } from './dono.ts';

const pastaDados = mkdtempSync(join(tmpdir(), 'atelie-telas-'));
const { app, auth, db } = await criarApp({
  pastaDados,
  url: 'http://localhost:3100',
  site: resolve(import.meta.dirname, '../../aplicativos/web/dist'),
  limitarAcessos: false,
});
await criarDono(auth, DONO);
salvarConfiguracoes(db, {
  ...Object.fromEntries(Object.entries(CONFIGURACOES).map(([k, c]) => [k, c.inicial])),
  whatsapp: '5511900000000',
  pixChave: '52998224725',
  pixNome: 'Dono de Teste',
  pixCidade: 'Recife',
});
const vitrine = [
  { nome: 'Concha', cor: 'Areia', p: { alturaMm: 70, diametroTopoMm: 110, barrigaMm: 10 } },
  {
    nome: 'Coluna',
    cor: 'Branco',
    p: {
      alturaMm: 130,
      torcaoGraus: 0,
      barrigaMm: 0,
      textura: { tipo: 'canelada', quantidade: 20, profundidadeMm: 2 },
    },
  },
  {
    nome: 'Cristal',
    cor: 'Verde-musgo',
    p: { barrigaMm: 0, torcaoGraus: 40, textura: { tipo: 'facetas', quantidade: 8 } },
  },
];
for (const { nome, cor, p } of vitrine) {
  const parametros = esquemaVaso.parse(p);
  db.insert(vasos)
    .values({
      nome,
      cor,
      parametros,
      publicado: true,
      versaoEsquema: VERSAO_ESQUEMA_VASO,
      hashGeometria: hashVaso(parametros),
    })
    .run();
}
await app.listen({ port: 3100, host: 'localhost' });
const fechar = async () => {
  await app.close();
  rmSync(pastaDados, { recursive: true, force: true });
  process.exit(0);
};
process.on('SIGINT', fechar);
process.on('SIGTERM', fechar);
