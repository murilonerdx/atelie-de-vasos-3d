---
name: validar-impressao
description: Confere se um vaso pode ser impresso. Use ao criar ou mudar forma, textura, furo ou exportação.
---
1. Gere o vaso com os valores mínimo, padrão e máximo do que mudou.
2. Rode npm run test:geometria.
3. Confira: um corpo só, fechado, parede, balanço, tamanho, furo e estabilidade (PROMPT.md, 7.4).
4. Reabra o 3MF e o STL exportados. O volume deve bater com o original em até 0,1%.
5. Informe uma tabela com caso, resultado e medida. Separe medido de estimado.
