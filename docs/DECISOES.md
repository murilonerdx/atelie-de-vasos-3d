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

## Diferenças em relação ao PROMPT.md

- Tailwind, three.js, Fastify e as outras bibliotecas entram na fase que as usa.
- `clientes` (seção 11) não tem campo de endereço, mas a LGPD na mesma seção prevê pedi-lo para entrega.
  Resolver na Fase 4.
