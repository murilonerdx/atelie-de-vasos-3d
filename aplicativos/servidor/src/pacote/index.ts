import { createHash } from 'node:crypto';
import type { AreaUtil } from '@atelie/contratos';
import { codificarPNG, corDeHex, desenhar, exportar3MF, exportarSTL } from '@atelie/nucleo';
import { strToU8, zipSync } from 'fflate';
import { ErroDeUso } from '../erros.ts';
import { conferirFinal, imagemDasPecas } from '../servicos/geometria.ts';
import { gerarFicha, type PecaFicha } from './ficha.ts';
import { type DadosPacote, mensagemFornecedor, telefoneLegivel } from './mensagem.ts';

/** Vaso e pratinho em arquivos separados, já na posição de impressão. */
export async function gerarPacote(dados: DadosPacote, area: AreaUtil) {
  const raiz = `${dados.codigo}-v${dados.versao}`;
  const arquivos: Record<string, Uint8Array> = {};
  const fichas: PecaFicha[] = [];
  for (const [n, item] of dados.itens.entries()) {
    const { pecas, medidas, resultado, conferencia } = conferirFinal(item.vaso, area);
    if (!pecas || !medidas || resultado === 'reprovado')
      throw new ErroDeUso(
        'Este vaso foi reprovado na conferência. Corrija o desenho antes de gerar os arquivos.',
        409,
        conferencia.filter((c) => c.resultado === 'reprovado'),
      );
    const pre = dados.itens.length > 1 ? `${raiz}_item${n + 1}` : raiz;
    const gravar = (nome: string, malha: typeof pecas.vaso) => {
      arquivos[`${pre}_${nome}.3mf`] = exportar3MF(
        malha,
        `${dados.codigo} v${dados.versao} ${nome}`,
      );
      arquivos[`${pre}_${nome}.stl`] = exportarSTL(malha);
    };
    gravar('vaso', pecas.vaso);
    if (pecas.pratinho) gravar('pratinho', pecas.pratinho);
    arquivos[`${pre}_previa.png`] = imagemDasPecas(pecas, medidas, item.corHex);
    const frente = desenhar([{ malha: pecas.vaso, cor: corDeHex(item.corHex) }], {
      largura: 700,
      altura: 700,
      elevacao: 0,
    });
    fichas.push({
      item,
      medidas,
      frente: { ...frente, png: codificarPNG(frente) },
      arquivos: {
        vaso: `${pre}_vaso.3mf`,
        pratinho: pecas.pratinho ? `${pre}_pratinho.3mf` : null,
      },
    });
  }
  arquivos[`${raiz}_ficha-tecnica.pdf`] = await gerarFicha(dados, fichas);
  const mensagem = mensagemFornecedor(
    dados,
    fichas.map((f) => f.medidas),
  );
  arquivos['LEIA-ME.txt'] = strToU8(textoLeiaMe(dados, Object.keys(arquivos)));
  const zip = Buffer.from(zipSync(arquivos, { mtime: dados.data }));
  return {
    nome: `${raiz}.zip`,
    zip,
    sha256: createHash('sha256').update(zip).digest('hex'),
    mensagem,
  };
}

function textoLeiaMe(d: DadosPacote, nomes: string[]) {
  const troca = d.versao > 1 ? `ATENÇÃO: esta versão substitui as anteriores.\n\n` : '';
  const contato = d.atelie.whatsapp ? `\nDúvidas: ${telefoneLegivel(d.atelie.whatsapp)}` : '';
  return `\ufeffPedido ${d.codigo}, versão ${d.versao}
${d.atelie.nome}${contato}

${troca}1. Abra a ficha técnica em PDF: ela tem medidas, material, cor e quantidade.
2. Use os arquivos .3mf. Eles já estão em milímetros.
3. Os arquivos .stl são reserva. Se usar, escolha milímetros ao abrir.
4. Imprima de pé, sem suportes e com o modo vaso (espiral) desligado.
5. Vaso e pratinho são peças separadas. A quantidade de cada um está na ficha.

Arquivos:
${nomes
  .toSorted()
  .map((n) => `- ${n}`)
  .join('\n')}
`.replace(/\n/g, '\r\n');
}
