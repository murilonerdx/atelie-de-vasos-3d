# Estado do projeto

**Em 24/12/2026:** o dono pediu tudo de uma vez, sem parar entre fases. Editor, loja, pedidos, Pix,
pacote do fornecedor, inventor, estúdio, conexão com o Claude Code e caixas estão escritos.

## Direção escolhida pelo dono
- Sem letras nem textos nos modelos. Sem desenho carimbado na frente: a galeria esconde esses modelos
  (`MODELOS_DA_GALERIA`), mas eles ainda saem pelo nome, e os símbolos seguem no Estúdio.
- Gosta de camadas, cortadinhos, formas fora do padrão e da linha "Casa de vó".
- Sem chaves de API, Ollama ou Docker. Nada que pese no computador.
- Tudo precisa poder ser impresso: só `aprovado` aparece nas imagens de divulgação.

## Falta conferir
- Testes de código: contratos, servidor e hooks passam. Na geometria, 262 de 269 passaram; as 7 falhas
  foram corrigidas e repetidas com sucesso. Falta uma rodada completa depois da correção.
- Testes de tela: gatinho, estúdio, jeito do vaso e caixa passam no celular e no computador. Os
  outros não rodaram depois das últimas mudanças (`npm run test:telas`).
- "Curva em S" sobre o vaso padrão, que já é torcido, dá "Pode imprimir, com atenção".
- `docs/imagens/todos-os-modelos.jpg` é anterior às linhas novas
  (`node roteiros/apresentacao.ts <saida.png> <pasta de invenções>`).
- Planta de exemplo com folhas pode furar a parede em vaso torto. Só aparece na imagem.

## Não verificado no mundo real
- Nenhuma peça foi impressa e nenhuma caixa foi cortada ou dobrada.
- Quem imprime não confirmou o pacote nem as cores.
- Nenhum Pix real, nenhum domínio com HTTPS. Os arquivos do Docker nunca foram testados.
- Cores dos orixás variam conforme a casa. Não prometer cura nem proteção.

## Falta do dono
- Nome, contato, impressora, área útil, bico e materiais de quem imprime.
- WhatsApp, chave Pix, nome e cidade do recebedor, custos, valor da hora e margem.
- Decidir a licença do repositório.
- Aceitar ou trocar bibliotecas fora da lista: BlueOak-1.0.0 (`glob`, `minimatch`, `lru-cache`,
  `minipass`, `path-scurry`, `graceful-fs`), MPL-2.0 (`lightningcss`, só na construção),
  MIT e Zlib (`pako`) e `webgl-constants` (sem licença informada).
