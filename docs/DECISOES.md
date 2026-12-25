# Decisões

| Data | Decisão | Motivo |
|---|---|---|
| 24/12/2026 | Faixas do vaso ficam em uma tabela só (`FAIXAS`) | Formulário, API e IA usam os mesmos limites |
| 24/12/2026 | Contrato valida cada campo; o núcleo valida o que depende da peça pronta | Tamanho externo e distância entre furos exigem geometria |
| 24/12/2026 | Cachepô não é um campo: é o vaso com zero furos | Evita dois dados que podem se contradizer |
| 24/12/2026 | Conferência sem os seis itens não é aceita; lista vazia reprova | Falha de programa não pode liberar arquivo |
| 24/12/2026 | Pedido avança uma etapa por vez | Segue a seção 11; voltar etapa não foi pedido |
| 24/12/2026 | Contratos de preço e de IA ficam para as fases 4 e 5 | Ainda não há quem os use |
| 24/12/2026 | Testes de tela usam o Edge instalado (`NAVEGADOR=chrome` troca) | Não baixar outro navegador |
| 24/12/2026 | Playwright inicia o Vite direto, sem `npm` | Com `npm`, no Windows, o teste não encerrava |
| 24/12/2026 | Biome não formata `.claude/` nem Markdown | Os textos e hooks devem ficar iguais ao `PROMPT.md` |
| 24/12/2026 | Arquivos sempre com fim de linha LF | O Git do Windows trocaria e a verificação falharia |
| 24/12/2026 | Sem chave de API e sem Ollama: quem cria com IA é o Claude Code, por MCP | Pedido do dono; não pesa no computador |
| 24/12/2026 | O MCP não aprova pedido, não muda preço e não mostra dados de cliente | Decisão de dinheiro e dado pessoal fica com o dono |
| 24/12/2026 | O inventor sorteia parâmetros; só mostra o que a conferência completa aprova | Todo vaso inventado precisa passar na conferência |
| 24/12/2026 | Lascas de até 0,5 mm³ são retiradas da peça (`FARELO_MM3`) | Sobras do recorte virariam peças soltas |
| 24/12/2026 | Plantas aparecem só em fotos e na tela, nunca no arquivo | Mostram o vaso em uso sem mudar o produto |
| 24/12/2026 | Foto é reduzida no aparelho a 96 pontos de cinza | A foto original não sai do aparelho da pessoa |
| 24/12/2026 | Site aceita envios de até 160 KB | Três fotos em relevo e uma logo passam de 64 KB |
| 24/12/2026 | Formas livres dobram o vaso já pronto, com a parte de dentro junto | A parede acompanha a curva e a conferência mede a peça final |
| 24/12/2026 | Boca inclinada não conta como parede na medição | A borda fina de um corte torto dava parede de 0 mm, que não existe |
| 24/12/2026 | Asa e bico sobem sempre a 45° ou mais | Imprimem sem suporte |
| 24/12/2026 | Caixa em 3D, PDF e arquivo de corte saem da mesma conta | O molde não pode diferir do que a tela mostra |
| 24/12/2026 | Galeria sem modelos de símbolo na frente | Pedido do dono |

## Diferenças em relação ao PROMPT.md

- Tailwind, three.js, Fastify e as outras bibliotecas entram na fase que as usa.
- `clientes` (seção 11) não tem campo de endereço, mas a LGPD na mesma seção prevê pedi-lo para entrega.
  Resolver na Fase 4.
