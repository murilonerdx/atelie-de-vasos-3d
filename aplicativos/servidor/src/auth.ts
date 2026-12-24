import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { account, session, user, verification } from './banco/esquema.ts';
import type { Banco } from './banco/index.ts';

/** Segredo criado na primeira execução e guardado junto dos dados. */
function lerSegredo(pastaDados: string) {
  if (process.env.SEGREDO_LOGIN) return process.env.SEGREDO_LOGIN;
  const arquivo = join(pastaDados, 'segredo-login');
  if (!existsSync(arquivo))
    writeFileSync(arquivo, randomBytes(32).toString('base64url'), { mode: 0o600 });
  return readFileSync(arquivo, 'utf8').trim();
}

export function criarAuth(db: Banco, pastaDados: string, url: string, limitar: boolean) {
  return betterAuth({
    appName: 'Ateliê de Vasos',
    baseURL: url,
    basePath: '/api/auth',
    secret: lerSegredo(pastaDados),
    trustedOrigins: [url, 'http://localhost:5173', 'http://127.0.0.1:5173'].filter(
      (o, i) => i === 0 || (url.startsWith('http://') && o !== url),
    ),
    database: drizzleAdapter(db, {
      provider: 'sqlite',
      schema: { user, session, account, verification },
    }),
    // Não há cadastro aberto: a única conta é criada com o código mostrado no terminal.
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 10 },
    rateLimit: { enabled: limitar },
    telemetry: { enabled: false },
    session: { expiresIn: 60 * 60 * 24 * 30 },
  });
}
export type Auth = ReturnType<typeof criarAuth>;

export const temDono = (db: Banco) => db.select({ id: user.id }).from(user).get() !== undefined;

export async function criarDono(auth: Auth, d: { nome: string; email: string; senha: string }) {
  const ctx = await auth.$context;
  const novo = await ctx.internalAdapter.createUser(
    {
      name: d.nome,
      email: d.email.toLowerCase(),
      emailVerified: true,
    },
    { method: 'admin' },
  );
  await ctx.internalAdapter.linkAccount({
    userId: novo.id,
    providerId: 'credential',
    accountId: novo.id,
    password: await ctx.password.hash(d.senha),
  });
}

export async function trocarSenha(auth: Auth, db: Banco, senha: string) {
  const dono = db.select().from(user).get();
  if (!dono) throw new Error('Ainda não há conta criada.');
  const ctx = await auth.$context;
  await ctx.internalAdapter.updatePassword(dono.id, await ctx.password.hash(senha));
  db.delete(session).run();
  return dono.email;
}
