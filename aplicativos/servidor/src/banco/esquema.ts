import type { Configuracoes, Custos, Material, Situacao, Vaso } from '@atelie/contratos';
import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const quando = (nome: string) =>
  integer(nome, { mode: 'timestamp_ms' }).notNull().default(sql`(unixepoch() * 1000)`);

export const vasos = sqliteTable('vasos', {
  id: id(),
  nome: text('nome').notNull(),
  parametros: text('parametros', { mode: 'json' }).$type<Vaso>().notNull(),
  versaoEsquema: integer('versao_esquema').notNull(),
  hashGeometria: text('hash_geometria').notNull(),
  cor: text('cor').notNull().default(''),
  publicado: integer('publicado', { mode: 'boolean' }).notNull().default(false),
  criadoEm: quando('criado_em'),
});

export const clientes = sqliteTable('clientes', {
  id: id(),
  nome: text('nome').notNull(),
  whatsapp: text('whatsapp').notNull(),
  criadoEm: quando('criado_em'),
});

export const pedidos = sqliteTable(
  'pedidos',
  {
    id: id(),
    codigo: text('codigo').notNull(),
    clienteId: text('cliente_id').references(() => clientes.id, { onDelete: 'set null' }),
    situacao: text('situacao').$type<Situacao>().notNull().default('novo'),
    totalCentavos: integer('total_centavos'),
    prazo: text('prazo'),
    observacoes: text('observacoes').notNull().default(''),
    endereco: text('endereco').notNull().default(''),
    criadoEm: quando('criado_em'),
  },
  (t) => [uniqueIndex('pedidos_codigo').on(t.codigo), index('pedidos_situacao').on(t.situacao)],
);

export const itens = sqliteTable(
  'itens',
  {
    id: id(),
    pedidoId: text('pedido_id')
      .notNull()
      .references(() => pedidos.id, { onDelete: 'cascade' }),
    parametros: text('parametros', { mode: 'json' }).$type<Vaso>().notNull(),
    hashGeometria: text('hash_geometria').notNull(),
    cor: text('cor').notNull(),
    corHex: text('cor_hex').notNull(),
    material: text('material').$type<Material>().notNull(),
    quantidade: integer('quantidade').notNull(),
    precoCentavos: integer('preco_centavos'),
    custos: text('custos', { mode: 'json' }).$type<Custos>(),
  },
  (t) => [index('itens_pedido').on(t.pedidoId)],
);

export const eventos = sqliteTable(
  'eventos',
  {
    id: id(),
    pedidoId: text('pedido_id')
      .notNull()
      .references(() => pedidos.id, { onDelete: 'cascade' }),
    de: text('de').$type<Situacao>(),
    para: text('para').$type<Situacao>().notNull(),
    quando: quando('quando'),
    nota: text('nota').notNull().default(''),
  },
  (t) => [index('eventos_pedido').on(t.pedidoId)],
);

export const fornecedores = sqliteTable('fornecedores', {
  id: id(),
  nome: text('nome').notNull(),
  whatsapp: text('whatsapp').notNull().default(''),
  areaUtil: text('area_util', { mode: 'json' })
    .$type<{ larguraMm: number; profundidadeMm: number; alturaMm: number }>()
    .notNull(),
  materiais: text('materiais', { mode: 'json' }).$type<Material[]>().notNull(),
  bicoMm: real('bico_mm').notNull(),
  padrao: integer('padrao', { mode: 'boolean' }).notNull().default(false),
});

export const pacotes = sqliteTable(
  'pacotes',
  {
    id: id(),
    pedidoId: text('pedido_id')
      .notNull()
      .references(() => pedidos.id, { onDelete: 'cascade' }),
    versao: integer('versao').notNull(),
    arquivo: text('arquivo').notNull(),
    /** Texto pronto para o WhatsApp de quem imprime. */
    mensagem: text('mensagem').notNull().default(''),
    sha256: text('sha256').notNull(),
    criadoEm: quando('criado_em'),
  },
  (t) => [uniqueIndex('pacotes_versao').on(t.pedidoId, t.versao)],
);

export const configuracoes = sqliteTable('configuracoes', {
  chave: text('chave').$type<keyof Configuracoes>().primaryKey(),
  valor: text('valor', { mode: 'json' }).$type<unknown>().notNull(),
  conferidoPeloDono: integer('conferido_pelo_dono', { mode: 'boolean' }).notNull().default(false),
});

// Tabelas do Better Auth, com os nomes que ele espera.
const instante = (nome: string) => integer(nome, { mode: 'timestamp_ms' });
export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  createdAt: instante('created_at').notNull(),
  updatedAt: instante('updated_at').notNull(),
});
export const session = sqliteTable('session', {
  id: text('id').primaryKey(),
  expiresAt: instante('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: instante('created_at').notNull(),
  updatedAt: instante('updated_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
});
export const account = sqliteTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: instante('access_token_expires_at'),
  refreshTokenExpiresAt: instante('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: instante('created_at').notNull(),
  updatedAt: instante('updated_at').notNull(),
});
export const verification = sqliteTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: instante('expires_at').notNull(),
  createdAt: instante('created_at'),
  updatedAt: instante('updated_at'),
});
