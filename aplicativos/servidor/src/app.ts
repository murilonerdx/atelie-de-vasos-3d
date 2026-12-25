import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import rateLimit from '@fastify/rate-limit';
import estaticos from '@fastify/static';
import { fromNodeHeaders } from 'better-auth/node';
import Fastify from 'fastify';
import { ZodError, z } from 'zod';
import { criarAuth, criarDono, temDono } from './auth.ts';
import { abrirBanco } from './banco/index.ts';
import { ErroDeUso } from './erros.ts';
import type { Modelo } from './ia/modelo.ts';
import { rotasPainel } from './rotas/painel.ts';
import { rotasPublicas } from './rotas/publicas.ts';

export interface Opcoes {
  pastaDados: string;
  /** Se informada, o painel avisa quando o backup atrasa. */
  pastaBackups?: string;
  url: string;
  modelo?: Modelo | null;
  /** Pasta do site já construído. */
  site?: string;
  atrasDeProxy?: boolean;
  registrar?: boolean;
  limitarAcessos?: boolean;
}

const esquemaInstalacao = z.strictObject({
  codigo: z.string(),
  nome: z.string().trim().min(2, 'Escreva seu nome').max(80),
  email: z.email('Escreva um e-mail válido'),
  senha: z.string().min(10, 'Use pelo menos 10 caracteres').max(128),
});

export async function criarApp({
  pastaDados,
  pastaBackups,
  url,
  modelo = null,
  site,
  atrasDeProxy = false,
  registrar = false,
  limitarAcessos = true,
}: Opcoes) {
  const { db, sqlite } = abrirBanco(pastaDados);
  const auth = criarAuth(db, pastaDados, url, limitarAcessos);
  const codigoInstalacao = randomBytes(6).toString('hex');
  const app = Fastify({
    logger: registrar && { level: 'warn' },
    trustProxy: atrasDeProxy && ((_endereco, salto) => salto === 0), // só o proxy da frente diz o endereço
    bodyLimit: 160 * 1024, // cabe um vaso com três fotos em relevo e uma logo
  });
  if (limitarAcessos) await app.register(rateLimit, { global: false });

  app.addHook('onSend', async (_req, reply) => {
    reply.header('x-content-type-options', 'nosniff');
    reply.header('referrer-policy', 'same-origin');
    reply.header('x-frame-options', 'DENY');
    reply.header(
      'content-security-policy',
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'",
    );
  });

  app.setErrorHandler((erro: Error & { statusCode?: number }, _req, reply) => {
    if (erro instanceof ZodError) {
      const campos = Object.fromEntries(erro.issues.map((i) => [i.path.join('.'), i.message]));
      return reply
        .code(400)
        .send({ mensagem: erro.issues[0]?.message ?? 'Dados inválidos.', campos });
    }
    if (erro instanceof ErroDeUso)
      return reply.code(erro.codigo).send({ mensagem: erro.message, detalhes: erro.detalhes });
    if (erro.statusCode === 429)
      return reply.code(429).send({ mensagem: 'Muitas tentativas. Espere um minuto.' });
    if (erro.statusCode && erro.statusCode < 500)
      return reply.code(erro.statusCode).send({ mensagem: 'Não entendi esse pedido.' });
    app.log.error(erro);
    return reply.code(500).send({ mensagem: 'Algo falhou aqui. Tente de novo em instantes.' });
  });

  app.route({
    method: ['GET', 'POST'],
    url: '/api/auth/*',
    async handler(req, reply) {
      const headers = fromNodeHeaders(req.headers);
      headers.set('x-forwarded-for', req.ip); // o limite de tentativas usa o endereço real
      headers.delete('content-length');
      const r = await auth.handler(
        new Request(new URL(req.url, url), {
          method: req.method,
          headers,
          body: req.method === 'POST' ? JSON.stringify(req.body ?? {}) : null,
        }),
      );
      reply.code(r.status);
      r.headers.forEach((v, k) => {
        if (k !== 'set-cookie') reply.header(k, v);
      });
      const cookies = r.headers.getSetCookie();
      if (cookies.length) reply.header('set-cookie', cookies);
      return reply.send(await r.text());
    },
  });

  app.get('/api/saude', async () => ({ ok: true }));
  app.get('/api/instalacao', async () => ({ pronta: temDono(db) }));
  app.post(
    '/api/instalacao',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (req) => {
      const d = esquemaInstalacao.parse(req.body);
      if (temDono(db)) throw new ErroDeUso('A conta do ateliê já foi criada.', 409);
      const a = Buffer.from(d.codigo.trim());
      const b = Buffer.from(codigoInstalacao);
      if (a.length !== b.length || !timingSafeEqual(a, b))
        throw new ErroDeUso(
          'Código incorreto. Ele aparece no terminal onde o programa foi aberto.',
          403,
        );
      await criarDono(auth, d);
      return { ok: true };
    },
  );

  rotasPublicas(app, db, modelo);
  await app.register(
    async (painel) => {
      painel.addHook('onRequest', async (req) => {
        const sessao = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
        if (!sessao) throw new ErroDeUso('Entre na sua conta para continuar.', 401);
      });
      painel.addHook('onSend', async (_req, reply) => {
        reply.header('cache-control', 'no-store');
      });
      rotasPainel(painel, db, pastaDados, pastaBackups);
    },
    { prefix: '/api/painel' },
  );

  const comSite = site !== undefined && existsSync(site);
  if (comSite)
    await app.register(estaticos, {
      root: site,
      cacheControl: false,
      // Os arquivos de assets/ têm o conteúdo no nome; os outros podem mudar a cada versão.
      setHeaders: (reply, caminho) =>
        reply.header(
          'cache-control',
          /[\\/]assets[\\/]/.test(caminho) ? 'public, max-age=31536000, immutable' : 'no-cache',
        ),
    });
  app.setNotFoundHandler((req, reply) => {
    // Endereços de tela são resolvidos no navegador.
    if (comSite && req.method === 'GET' && !/^\/(api|assets)\//.test(req.url))
      return reply.sendFile('index.html');
    return reply.code(404).send({ mensagem: 'Endereço não encontrado.' });
  });
  app.addHook('onClose', async () => {
    sqlite.close();
  });
  return { app, db, sqlite, auth, codigoInstalacao, precisaInstalar: !temDono(db) };
}
