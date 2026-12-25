// Liga o Claude Code ao ateliê: ele cria, confere, salva e gera arquivos de vaso sozinho.
// Aprovar pedido, preço e dados de cliente ficam só no painel, com o dono.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CATEGORIAS,
  comNome,
  corDaIdeia,
  ESTETICAS,
  ESTILOS_ARTE,
  esquemaCaixa,
  esquemaMaterial,
  esquemaVaso,
  FORMAS,
  type Invencao,
  lerTamanho,
  MISTURAS,
  MODELOS,
  type NomeEstetica,
  PECAS,
  PLANTAS,
  SEMENTE_MAXIMA,
  TIPOS_DE_CAIXA,
  type Vaso,
} from '@atelie/contratos';
import { calcularCaixa, type Planta, svgDaCaixa, tamanhoParaCaixa } from '@atelie/nucleo';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { ambiente } from './ambiente.ts';
import { pedidos, vasos } from './banco/esquema.ts';
import { abrirBanco, type Banco } from './banco/index.ts';
import { ErroDeUso } from './erros.ts';
import { gerarPacote } from './pacote/index.ts';
import { moldeEmPdf } from './pacote/molde.ts';
import {
  areaUtil,
  fornecedorPadrao,
  lerConfiguracoes,
  materiaisDisponiveis,
} from './servicos/configuracoes.ts';
import { imagemPlantada, inventarUm, resumir } from './servicos/geometria.ts';
import { gerarCodigo } from './servicos/pedidos.ts';
import { linhaVaso } from './servicos/vasos.ts';

interface Rascunho {
  nome: string;
  vaso: Vaso;
  cor: string;
  /** Cores que combinam com a ideia, para as ramificações. */
  cores: string[];
}
const chaves = <T extends object>(o: T) => Object.keys(o) as [keyof T & string];
const comTexto = (dados: unknown) => ({
  type: 'text' as const,
  text: typeof dados === 'string' ? dados : JSON.stringify(dados, null, 1),
});

export function criarMcp(db: Banco, pastaDados: string) {
  const mcp = new McpServer(
    { name: 'atelie-de-vasos', version: '1.0.0' },
    {
      instructions:
        'Cria vasos 3D prontos para imprimir. Comece por ver_opcoes. Use desenhar_vaso para um pedido específico e inventar_vasos para ideias novas. Cada desenho ganha um rascunho (R1, R2...) que serve para mudar, ramificar, salvar e gerar arquivos. Mostre a imagem à pessoa e fale em português simples. Só use vaso aprovado na conferência. Publique na loja só quando a pessoa pedir.',
    },
  );
  const rascunhos = new Map<string, Rascunho>();
  let contador = 0;

  const guardar = (r: Rascunho) => {
    const id = `R${++contador}`;
    rascunhos.set(id, r);
    return id;
  };
  /** Aceita um rascunho desta conversa ou um vaso já salvo. */
  const achar = (id: string): Rascunho => {
    const r = rascunhos.get(id.toUpperCase());
    if (r) return r;
    const v = db.select().from(vasos).where(eq(vasos.id, id)).get();
    if (!v)
      throw new ErroDeUso(`Não achei "${id}". Use um rascunho como R1 ou o id de listar_vasos.`);
    return { nome: v.nome, vaso: esquemaVaso.parse(v.parametros), cor: v.cor, cores: [v.cor] };
  };
  const cores = () => lerConfiguracoes(db).valores.cores;
  const corDaLoja = (nome: string) => {
    const cor = cores().find((c) => c.nome.toLowerCase() === nome.toLowerCase());
    if (!cor)
      throw new ErroDeUso(
        `Cor "${nome}" não existe. Use: ${cores()
          .map((c) => c.nome)
          .join(', ')}.`,
      );
    return cor;
  };
  const mostrar = (r: Rascunho, planta?: Planta) => {
    const area = areaUtil(db);
    const { medidas, conferencia, resultado } = resumir(r.vaso, area);
    const hex = corDaLoja(r.cor).hex;
    const png = imagemPlantada(r.vaso, hex, area, planta);
    const dados = {
      rascunho: guardar(r),
      nome: r.nome,
      cor: r.cor,
      resultado,
      medidas: medidas?.vaso,
      ...(r.vaso.nome.texto && {
        nome_gravado: `${r.vaso.nome.texto} (${Math.abs(r.vaso.nome.angulo) > 90 ? 'atrás' : 'na frente'})`,
      }),
      problemas: conferencia
        .filter((c) => c.resultado !== 'aprovado')
        .map((c) => ({ mensagem: c.mensagem, sugestoes: c.correcoes.map((x) => x.rotulo) })),
    };
    const imagem = { type: 'image' as const, data: png.toString('base64'), mimeType: 'image/png' };
    return [comTexto(dados), ...(png.length > 0 ? [imagem] : [])];
  };

  mcp.registerTool(
    'ver_opcoes',
    {
      title: 'Ver opções',
      description:
        'Lista modelos, símbolos, desenhos em relevo, estéticas, cores, materiais e todos os campos que podem mudar em um vaso.',
      annotations: { readOnlyHint: true },
    },
    () => ({
      content: [
        comTexto({
          modelos: Object.fromEntries(
            Object.entries(CATEGORIAS).map(([id, nome]) => [
              nome,
              MODELOS.filter((m) => m.categoria === id).map((m) => `${m.id}: ${m.nome}`),
            ]),
          ),
          jeitos_do_vaso: FORMAS,
          figuras: PECAS,
          desenhos: ESTILOS_ARTE,
          misturas: MISTURAS,
          esteticas: ESTETICAS,
          plantas: PLANTAS,
          cores: cores().map((c) => c.nome),
          materiais: materiaisDisponiveis(db),
        }),
        comTexto({ campos_do_vaso: z.toJSONSchema(esquemaVaso, { io: 'input' }) }),
      ],
    }),
  );

  mcp.registerTool(
    'desenhar_vaso',
    {
      title: 'Desenhar vaso',
      description:
        'Desenha um vaso, confere se dá para imprimir e devolve a imagem com planta. Parte de um modelo, de um rascunho ou de um vaso salvo, e aplica as mudanças.',
      inputSchema: {
        base: z
          .string()
          .optional()
          .describe(
            'Id de modelo (gatinho-sentado), rascunho (R1) ou vaso salvo. Vazio: vaso simples.',
          ),
        mudancas: z
          .record(z.string(), z.unknown())
          .default({})
          .describe(
            'Só os campos que mudam, como em campos_do_vaso. Listas são trocadas inteiras.',
          ),
        nome: z.string().max(80).optional(),
        cor: z.string().optional().describe('Nome de uma cor de ver_opcoes.'),
        planta: z.enum(chaves(PLANTAS)).optional(),
      },
    },
    ({ base, mudancas, nome, cor, planta }) => {
      const modelo = MODELOS.find((m) => m.id === base);
      const de: Rascunho = modelo
        ? { nome: modelo.nome, vaso: modelo.vaso, cor: '', cores: [] }
        : base
          ? achar(base)
          : { nome: 'Vaso novo', vaso: esquemaVaso.parse({}), cor: '', cores: [] };
      const juntar = (campo: 'textura' | 'nome') =>
        typeof mudancas[campo] === 'object' && mudancas[campo] !== null
          ? { [campo]: { ...de.vaso[campo], ...mudancas[campo] } }
          : {};
      const pedido = esquemaVaso.parse({
        ...de.vaso,
        ...mudancas,
        ...juntar('textura'),
        ...juntar('nome'),
      });
      // Sem lugar escolhido, o nome vai na frente, ou atrás quando já há um desenho na frente.
      const { texto, angulo, altura } = z
        .looseObject({ texto: z.string(), angulo: z.unknown(), altura: z.unknown() })
        .partial()
        .catch({})
        .parse(mudancas.nome);
      const vaso =
        texto && angulo === undefined && altura === undefined
          ? comNome(comNome(pedido, ''), texto)
          : pedido;
      const nomeDaCor = corDaLoja(cor ?? (de.cor || (cores()[0]?.nome ?? ''))).nome;
      return { content: mostrar({ ...de, vaso, nome: nome ?? de.nome, cor: nomeDaCor }, planta) };
    },
  );

  mcp.registerTool(
    'inventar_vasos',
    {
      title: 'Inventar vasos',
      description:
        'Inventa vasos inéditos em uma estética, ou cria variações de um vaso. Só devolve os aprovados na conferência de impressão.',
      inputSchema: {
        estetica: z.enum(chaves(ESTETICAS)).optional().describe('Vazio: surpresa.'),
        ramificar: z
          .string()
          .optional()
          .describe('Rascunho ou vaso salvo de onde saem as variações.'),
        quantos: z.number().int().min(1).max(6).default(3),
        semente: z
          .number()
          .int()
          .min(0)
          .max(SEMENTE_MAXIMA)
          .optional()
          .describe('A mesma semente repete o mesmo resultado.'),
      },
    },
    ({ estetica, ramificar, quantos, semente }) => {
      const mae = ramificar ? achar(ramificar) : null;
      const inicio = semente ?? Math.floor(Math.random() * SEMENTE_MAXIMA);
      const ideias = Array.from({ length: quantos }, (_, i): Invencao | null =>
        inventarUm({
          estetica: (estetica as NomeEstetica | undefined) ?? null,
          mae,
          semente: inicio + i,
          area: areaUtil(db),
        }),
      ).filter((x) => x !== null);
      if (ideias.length === 0)
        throw new ErroDeUso('Nenhuma ideia passou na conferência desta vez. Tente outra estética.');
      return {
        content: ideias.flatMap(({ vaso, nome, cores: queridas }, i) =>
          mostrar({
            nome,
            vaso,
            cor: corDaIdeia(queridas, cores(), i)?.nome ?? '',
            cores: queridas,
          }),
        ),
      };
    },
  );

  mcp.registerTool(
    'salvar_vaso',
    {
      title: 'Salvar vaso',
      description:
        'Guarda um rascunho em Meus vasos. Com publicar verdadeiro, ele aparece na loja: só use quando a pessoa pedir.',
      inputSchema: {
        rascunho: z.string(),
        nome: z.string().trim().min(1).max(80).optional(),
        publicar: z.boolean().default(false),
      },
    },
    ({ rascunho, nome, publicar }) => {
      const r = achar(rascunho);
      const linha = linhaVaso(db, {
        nome: nome ?? r.nome,
        parametros: r.vaso,
        cor: r.cor,
        publicado: publicar,
      });
      const v = db.insert(vasos).values(linha).returning().get();
      return { content: [comTexto({ id: v.id, nome: v.nome, na_loja: v.publicado })] };
    },
  );

  mcp.registerTool(
    'gerar_arquivos',
    {
      title: 'Gerar arquivos de impressão',
      description:
        'Gera o ZIP para quem imprime: 3MF, STL, ficha técnica em PDF e imagem. Vaso reprovado é recusado.',
      inputSchema: {
        rascunho: z.string().describe('Rascunho (R1) ou id de vaso salvo.'),
        material: esquemaMaterial.default('PETG'),
        quantidade: z.number().int().min(1).max(100).default(1),
      },
    },
    async ({ rascunho, material, quantidade }) => {
      const r = achar(rascunho);
      const cor = corDaLoja(r.cor);
      if (!materiaisDisponiveis(db).includes(material))
        throw new ErroDeUso(`Quem imprime trabalha com: ${materiaisDisponiveis(db).join(', ')}.`);
      const { nomeAtelie, whatsapp } = lerConfiguracoes(db).valores;
      const pacote = await gerarPacote(
        {
          codigo: gerarCodigo().replace('PED', 'TESTE'),
          versao: 1,
          data: new Date(),
          atelie: { nome: nomeAtelie, whatsapp },
          bicoMm: fornecedorPadrao(db)?.bicoMm ?? 0.4,
          itens: [{ vaso: r.vaso, cor: cor.nome, corHex: cor.hex, material, quantidade }],
        },
        areaUtil(db),
      );
      const pasta = join(pastaDados, 'avulsos');
      mkdirSync(pasta, { recursive: true });
      const arquivo = join(pasta, pacote.nome);
      writeFileSync(arquivo, pacote.zip);
      return { content: [comTexto({ arquivo, mensagem_para_quem_imprime: pacote.mensagem })] };
    },
  );

  mcp.registerTool(
    'criar_caixa',
    {
      title: 'Criar caixa de papelão',
      description:
        'Calcula uma caixa de papelão sob medida para um vaso, com cortes e dobras, e gera o molde em tamanho real (PDF em folhas A4 e SVG para máquina de corte). Use o vaso ou as medidas.',
      inputSchema: {
        vaso: z.string().optional().describe('Rascunho (R1) ou id de vaso salvo.'),
        tamanho: z
          .string()
          .optional()
          .describe('Tamanho do vaso, como a pessoa falou: "12 por 15 cm". Sem unidade, é cm.'),
        tipo: z.enum(chaves(TIPOS_DE_CAIXA)).default('abas'),
        folga_mm: z.number().min(0).max(80).default(15).describe('Proteção em cada lado.'),
        papelao_mm: z.number().min(0.3).max(8).default(3),
      },
    },
    async ({ vaso, tamanho, tipo, folga_mm, papelao_mm }) => {
      const medir = (id: string) => {
        const { medidas } = resumir(achar(id).vaso, areaUtil(db));
        return medidas && tamanhoParaCaixa(medidas);
      };
      const lido = vaso ? medir(vaso) : tamanho ? lerTamanho(tamanho) : null;
      if (!lido)
        throw new ErroDeUso('Informe um vaso ou um tamanho com largura e altura: "12 por 15 cm".');
      const pedido = esquemaCaixa.parse({
        ...lido,
        tipo,
        folgaMm: folga_mm,
        papelaoMm: papelao_mm,
      });
      const molde = calcularCaixa(pedido);
      const pasta = join(pastaDados, 'caixas');
      mkdirSync(pasta, { recursive: true });
      const { dentro } = molde;
      const base = join(
        pasta,
        `caixa-${tipo}-${[dentro.larguraMm, dentro.profundidadeMm, dentro.alturaMm].map(Math.round).join('x')}-p${papelao_mm}`,
      );
      writeFileSync(`${base}.pdf`, await moldeEmPdf(pedido));
      writeFileSync(`${base}.svg`, svgDaCaixa(molde));
      return {
        content: [
          comTexto({
            vaso_mm: lido,
            dentro_mm: dentro,
            fora_mm: molde.fora,
            papelao_aberto_mm: { largura: molde.larguraMm, altura: molde.alturaMm },
            molde_para_imprimir: `${base}.pdf`,
            arquivo_de_corte: `${base}.svg`,
            aviso: 'Imprimir em 100% e conferir a régua de 10 cm antes de cortar.',
          }),
        ],
      };
    },
  );

  mcp.registerTool(
    'listar_vasos',
    {
      title: 'Listar vasos salvos',
      description: 'Mostra os vasos guardados e quais estão na loja.',
      annotations: { readOnlyHint: true },
    },
    () => ({
      content: [
        comTexto(
          db
            .select({ id: vasos.id, nome: vasos.nome, cor: vasos.cor, na_loja: vasos.publicado })
            .from(vasos)
            .orderBy(desc(vasos.criadoEm))
            .all(),
        ),
      ],
    }),
  );

  mcp.registerTool(
    'listar_pedidos',
    {
      title: 'Listar pedidos',
      description: 'Código, situação e prazo dos pedidos. Sem dados de cliente.',
      annotations: { readOnlyHint: true },
    },
    () => ({
      content: [
        comTexto(
          db
            .select({
              codigo: pedidos.codigo,
              situacao: pedidos.situacao,
              prazo: pedidos.prazo,
              criado_em: pedidos.criadoEm,
            })
            .from(pedidos)
            .orderBy(desc(pedidos.criadoEm))
            .limit(100)
            .all(),
        ),
      ],
    }),
  );
  return mcp;
}

if (import.meta.main) {
  const { db } = abrirBanco(ambiente.pastaDados);
  await criarMcp(db, ambiente.pastaDados).connect(new StdioServerTransport());
}
