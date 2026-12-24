CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `clientes` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`whatsapp` text NOT NULL,
	`criado_em` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `configuracoes` (
	`chave` text PRIMARY KEY NOT NULL,
	`valor` text NOT NULL,
	`conferido_pelo_dono` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `eventos` (
	`id` text PRIMARY KEY NOT NULL,
	`pedido_id` text NOT NULL,
	`de` text,
	`para` text NOT NULL,
	`quando` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`nota` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`pedido_id`) REFERENCES `pedidos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `eventos_pedido` ON `eventos` (`pedido_id`);--> statement-breakpoint
CREATE TABLE `fornecedores` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`whatsapp` text DEFAULT '' NOT NULL,
	`area_util` text NOT NULL,
	`materiais` text NOT NULL,
	`bico_mm` real NOT NULL,
	`padrao` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `itens` (
	`id` text PRIMARY KEY NOT NULL,
	`pedido_id` text NOT NULL,
	`parametros` text NOT NULL,
	`hash_geometria` text NOT NULL,
	`cor` text NOT NULL,
	`cor_hex` text NOT NULL,
	`material` text NOT NULL,
	`quantidade` integer NOT NULL,
	`preco_centavos` integer,
	`custos` text,
	FOREIGN KEY (`pedido_id`) REFERENCES `pedidos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `itens_pedido` ON `itens` (`pedido_id`);--> statement-breakpoint
CREATE TABLE `pacotes` (
	`id` text PRIMARY KEY NOT NULL,
	`pedido_id` text NOT NULL,
	`versao` integer NOT NULL,
	`arquivo` text NOT NULL,
	`mensagem` text DEFAULT '' NOT NULL,
	`sha256` text NOT NULL,
	`criado_em` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`pedido_id`) REFERENCES `pedidos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pacotes_versao` ON `pacotes` (`pedido_id`,`versao`);--> statement-breakpoint
CREATE TABLE `pedidos` (
	`id` text PRIMARY KEY NOT NULL,
	`codigo` text NOT NULL,
	`cliente_id` text,
	`situacao` text DEFAULT 'novo' NOT NULL,
	`total_centavos` integer,
	`prazo` text,
	`observacoes` text DEFAULT '' NOT NULL,
	`endereco` text DEFAULT '' NOT NULL,
	`criado_em` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`cliente_id`) REFERENCES `clientes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pedidos_codigo` ON `pedidos` (`codigo`);--> statement-breakpoint
CREATE INDEX `pedidos_situacao` ON `pedidos` (`situacao`);--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `vasos` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`parametros` text NOT NULL,
	`versao_esquema` integer NOT NULL,
	`hash_geometria` text NOT NULL,
	`cor` text DEFAULT '' NOT NULL,
	`publicado` integer DEFAULT false NOT NULL,
	`criado_em` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer,
	`updated_at` integer
);
