# Ateliê de Vasos

**Português** | [English](README.en.md)

Crie vasos 3D, venda e envie os arquivos a quem imprime. Feito para quem não entende de
modelagem 3D: escolha um modelo, mude o que quiser e baixe os arquivos conferidos.

![Vasos com camadas e recortes](docs/imagens/destaques-18.jpg)

> Imagens feitas no computador. Nenhuma peça foi impressa ainda: faça um teste antes de vender.

## Instalar

1. Instale o [Node.js](https://nodejs.org) 24 ou mais novo e o [Git](https://git-scm.com).
2. Baixe o projeto:

```powershell
git clone https://github.com/murilonerdx/atelie-de-vasos-3d.git
```

## Abrir

No Windows, dê dois cliques em **Abrir Atelie.cmd**. A primeira vez demora alguns minutos.
O navegador abre sozinho em http://localhost:3000.

Em outros sistemas, dentro da pasta, rode `npm install`, `npm run build` e `npm start`.

No primeiro acesso, abra http://localhost:3000/entrar e use o código que aparece na janela preta.

## Usar

![Editor com o vaso em 3D e a lista de modelos](docs/imagens/editor.jpg)

| Aba | O que faz |
|---|---|
| Modelos | Vasos prontos, por tema: camadas e recortes, fora do padrão, casa de vó, bichinhos e outros |
| Inventar | O ateliê cria vasos inéditos. **Ramificar** cria seis variações de um deles |
| Estúdio | Arraste símbolos, formas, carinhas e fotos para o vaso |
| Nome e logo | Grava um nome ou a sua marca |
| Cor e material, Tamanho, Detalhes | Ajustes finos. Em **Detalhes**, *Jeito do vaso* entorta, amassa ou lapida o corpo inteiro |

Vaso reprovado na conferência não vai para a loja nem gera arquivo.

## Fazer a caixa de papelão

O programa calcula a caixa pelo tamanho do vaso, com cortes, dobras e espaço para a proteção.

![Gerador de caixa: medidas, caixa dobrando em 3D e papelão aberto com cortes e dobras](docs/imagens/gerador-de-caixa.jpg)

Clique em **Fazer caixa**, ao lado do vaso no editor. O dono também acha **Caixas** no menu.

1. Escreva o tamanho do vaso, como "12 por 15 cm".
2. Escolha o tipo de caixa, a proteção e o papelão.
3. Baixe o molde em PDF (folhas A4) ou o arquivo para máquina de corte.
4. Imprima em 100%, confira a régua de 10 cm, corte nas linhas escuras e dobre nas azuis.

Faça uma caixa de teste antes de cortar várias: nenhuma foi montada com papelão de verdade ainda.

## Vender

1. Entre como dono em `/entrar` e preencha as configurações: WhatsApp, Pix, valores e quem imprime.
2. Salve um vaso e publique na loja.
3. Quando chegar um pedido, confira e aprove o preço no painel.
4. Baixe o pacote do pedido e mande a quem imprime.

## Pedir ao Claude Code

Abra o Claude Code nesta pasta e aceite a conexão `atelie`. Depois, peça em português:

- "Crie um vaso de gatinho com o nome Luna, em coral."
- "Invente 5 vasos místicos e faça variações do segundo."
- "Faça a caixa para um vaso de 12 por 15 cm."
- "Salve o R3 como Lua Azul e gere os arquivos para imprimir."

Ele não aprova pedidos, não muda preços e não vê dados de clientes.
Foto e logo entram pelo Estúdio e pela aba Nome e logo.

## Imagens para divulgar

Ficam em `docs/imagens`. Para refazer:

```powershell
node roteiros/destaques.ts docs/imagens/novas
```

## Manutenção

| Comando | Para quê |
|---|---|
| `npm run backup` | Copia pedidos e vasos para `backups` |
| `npm run restaurar -- <pasta do backup> <pasta nova>` | Recupera um backup |
| `npm run senha -- <senha nova>` | Troca a senha do dono |
| `npm run dev` | Abre em modo de desenvolvimento |
| `npm run verificar` | Confere o código e roda os testes |
| `npm run test:telas` | Testa as telas no celular e no computador |

Os arquivos do Docker existem, mas nunca foram testados.

## Como o código está dividido

| Pasta | O que tem |
|---|---|
| `pacotes/contratos` | Campos, limites, modelos e regras de preço |
| `pacotes/nucleo` | Desenho 3D, conferência de impressão, caixa e exportação 3MF e STL |
| `aplicativos/servidor` | API, banco SQLite, pedidos, pacote do fornecedor e conexão com o Claude Code |
| `aplicativos/web` | Telas |
| `roteiros` | Geram as miniaturas e as imagens de divulgação |

Banco, pedidos e senhas ficam só no seu computador, na pasta `dados`, fora do Git.
O que falta e o que não foi testado está em [docs/ESTADO.md](docs/ESTADO.md).

## Licença

[MIT](LICENSE): pode usar, mudar e vender, mantendo o aviso de autoria. As letras em relevo seguem a
[licença OFL](pacotes/nucleo/src/letras.LICENCA-OFL.txt), e cada biblioteca segue a sua.
