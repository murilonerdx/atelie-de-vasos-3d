// Pix "copia e cola" no padrão BR Code (EMV), com CRC16, conforme o manual do Banco Central.
import type { Configuracoes } from '@atelie/contratos';

const campo = (id: string, valor: string) =>
  `${id}${String(valor.length).padStart(2, '0')}${valor}`;

export function crc16(texto: string) {
  let crc = 0xffff;
  for (const byte of Buffer.from(texto, 'utf8')) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : crc << 1;
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 .-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function digitosConferem(n: string, base: number, pesoMax: number) {
  for (let i = base; i < n.length; i++) {
    let soma = 0;
    let peso = 2;
    for (let j = i - 1; j >= 0; j--) {
      soma += (n.charCodeAt(j) - 48) * peso; // letras do CNPJ novo valem o código ASCII menos 48
      peso = peso === pesoMax ? 2 : peso + 1;
    }
    const resto = soma % 11;
    if (Number(n[i]) !== (resto < 2 ? 0 : 11 - resto)) return false;
  }
  return !/^(\d)\1+$/.test(n);
}
export const cpfValido = (n: string) => /^\d{11}$/.test(n) && digitosConferem(n, 9, 12);
export const cnpjValido = (n: string) => /^[0-9A-Z]{12}\d{2}$/.test(n) && digitosConferem(n, 12, 9);

/** Devolve a chave no formato que o banco espera, ou `null` se não reconhecer. */
export function normalizarChavePix(bruta: string): string | null {
  const v = bruta.trim();
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)) return v.toLowerCase();
  if (v.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v.toLowerCase() : null;
  if (/^\+55[\d\s().-]+$/.test(v)) {
    const n = v.replace(/\D/g, '');
    return /^55\d{10,11}$/.test(n) ? `+${n}` : null;
  }
  const n = v.replace(/[\s./-]/g, '').toUpperCase();
  // Onze números podem ser CPF ou celular: celular precisa vir com +55, para não errar o destino.
  return cpfValido(n) || cnpjValido(n) ? n : null;
}

type DadosPix = Pick<Configuracoes, 'pixChave' | 'pixNome' | 'pixCidade'>;

export function validarDadosPix({ pixChave, pixNome, pixCidade }: DadosPix): string | null {
  if (!normalizarChavePix(pixChave))
    return 'A chave Pix não foi reconhecida. Se for celular, escreva com +55 na frente.';
  if (!semAcento(pixNome)) return 'Escreva o nome de quem recebe o Pix.';
  if (!semAcento(pixCidade)) return 'Escreva a cidade de quem recebe o Pix.';
  return null;
}

/** `null` enquanto o dono não preencher os dados. */
export function gerarPix(
  dados: DadosPix,
  { valorCentavos, txid = '***' }: { valorCentavos?: number; txid?: string } = {},
): string | null {
  if (validarDadosPix(dados)) return null;
  const chave = normalizarChavePix(dados.pixChave) as string;
  const partes = [
    campo('00', '01'),
    campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave)),
    campo('52', '0000'),
    campo('53', '986'),
    ...(valorCentavos ? [campo('54', (valorCentavos / 100).toFixed(2))] : []),
    campo('58', 'BR'),
    campo('59', semAcento(dados.pixNome).slice(0, 25).trim()),
    campo('60', semAcento(dados.pixCidade).slice(0, 15).trim()),
    campo(
      '62',
      campo('05', txid === '***' ? txid : txid.replace(/[^A-Za-z0-9]/g, '').slice(0, 25)),
    ),
    '6304',
  ].join('');
  return partes + crc16(partes);
}
