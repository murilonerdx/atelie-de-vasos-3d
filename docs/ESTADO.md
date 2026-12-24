# Estado do projeto

**Fase atual:** 0 (Base) concluída em 24/12/2026. Aguardando aprovação do dono para a Fase 1.

## O que existe
- `CLAUDE.md`, 4 hooks, 7 agentes e 4 skills, copiados sem alteração do `PROMPT.md`.
- `pacotes/contratos`: vaso (seção 6), conferência, fornecedor e situações do pedido.
- `pacotes/nucleo`: só carrega o `manifold-3d`. A geometria entra na Fase 1.
- `aplicativos/web`: página provisória. `aplicativos/servidor`: vazio até a Fase 3.
- Comandos: `dev`, `test:geometria`, `verificar`, `test:telas`.

## Decisões que esperam o dono
1. **Licença:** o Vite instala `lightningcss` (MPL-2.0), fora da lista aceita. Só roda na construção do site.
2. **Hook no Windows:** `proteger.mjs` não vigia a ferramenta PowerShell. Sugestão: incluí-la.
3. **Referências:** o hook bloqueia gravar em `testes/referencia`, e a Fase 1 precisa criar as seis.

## Para a Fase 1
- O código da seção 7.1 já foi rodado com `manifold-3d` 4.0.0: os seis casos bateram com a 7.2.
- **Furos que se encostam:** 7 furos de 15 mm em base de 70 mm soltam um pedaço do fundo (dois corpos).
  Validar a distância entre furos e até a parede no núcleo.
- **Muitas repetições:** 60 ondas com 180 divisões dão 3 pontos por onda, e o relevo não chega ao valor
  pedido. Calcular as divisões pela quantidade, sem mudar os seis casos de referência.
- **Tamanho externo:** calcular pela peça pronta, incluindo o pratinho. Com base de 200 mm e parede de
  5 mm, ele mede 222 mm e não cabe na área padrão de 220 mm.

## Falta do dono (não bloqueia a Fase 1)
- Antes da Fase 3: nome e contato de quem imprime; impressora, área útil, bico e materiais.
- Antes da Fase 4: WhatsApp; chave Pix, nome e cidade do recebedor; valor da hora e margem.

## Não verificado
- Nenhuma peça foi impressa.
- Os agentes e as skills foram criados, mas ainda não foram usados.
- `interface` e `qualidade` dependem do Playwright MCP, que ainda não foi instalado.
