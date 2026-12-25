// Tudo que se arrasta no Estúdio vira um "item", seja figura, nome, logo ou foto.
import {
  type Enfeite,
  ehSimbolo,
  esquemaEnfeite,
  type Foto,
  LIMITE_ENFEITES,
  LIMITE_FOTOS,
  PECAS,
  PECAS_DA_BORDA,
  type Peca,
  type Vaso,
} from '@atelie/contratos';

export interface Lugar {
  angulo: number;
  altura: number;
}
interface Ajuste extends Lugar {
  tamanho: number;
  girar: number;
  relevo: number;
  proporcao: number;
  par: boolean;
}
export type CampoItem = keyof Ajuste;
export interface Item extends Partial<Omit<Ajuste, keyof Lugar | 'tamanho'>>, Lugar {
  id: string;
  nome: string;
  tamanho: number;
  /** Medidas aproximadas na parede, em mm. */
  largura: number;
  alto: number;
  faixas: Partial<Record<CampoItem, [number, number]>>;
}

const media = (v: Vaso) => (v.diametroTopoMm + v.diametroBaseMm) / 2;

export function listarItens(v: Vaso): Item[] {
  const W = media(v);
  const itens: Item[] = v.enfeites.map((e, i) => {
    const naBorda = PECAS_DA_BORDA.includes(e.peca);
    const faixa = e.peca.startsWith('faixa');
    const largura = faixa ? W * 3 : (W * e.tamanho) / 100;
    const alto = faixa ? (W * e.tamanho) / 100 : largura * e.proporcao;
    return {
      ...e,
      id: `enfeite:${i}`,
      nome: PECAS[e.peca],
      altura: naBorda ? 100 : e.altura,
      largura,
      alto,
      faixas: {
        tamanho: [faixa ? 4 : 5, faixa ? 40 : 100],
        relevo: [0.8, e.peca === 'bola' ? 20 : 8],
        ...(faixa || naBorda ? {} : { girar: [-180, 180] }),
        ...(faixa ? {} : { angulo: [-180, 180], proporcao: [0.3, 3] }),
        ...(naBorda ? {} : { altura: [v.corpo === 'nenhum' ? 0 : -60, 100] }),
      },
    };
  });
  const lugar: Item['faixas'] = { angulo: [-180, 180], altura: [5, 95] };
  if (v.nome.texto.trim()) {
    const alto = (W * v.nome.tamanho) / 100;
    itens.push({
      ...v.nome,
      id: 'nome',
      nome: `Nome: ${v.nome.texto}`,
      largura: Math.min(v.nome.texto.length * alto * 0.8, W * 1.4),
      alto,
      faixas: { ...lugar, tamanho: [6, 50] },
    });
  }
  if (v.logo) {
    const lado = (W * v.logo.tamanho) / 100;
    itens.push({
      id: 'logo',
      nome: 'Sua logo',
      angulo: v.logo.angulo,
      altura: v.logo.altura,
      tamanho: v.logo.tamanho,
      largura: lado,
      alto: lado,
      faixas: { ...lugar, tamanho: [10, 100] },
    });
  }
  v.fotos.forEach((f, i) => {
    const largura = (W * f.tamanho) / 100;
    itens.push({
      id: `foto:${i}`,
      nome: 'Foto',
      angulo: f.angulo,
      altura: f.altura,
      tamanho: f.tamanho,
      girar: f.girar,
      largura,
      alto: (largura * f.linhas) / f.colunas,
      faixas: { ...lugar, altura: [0, 100], tamanho: [15, 150], girar: [-180, 180] },
    });
  });
  return itens;
}

const indice = (id: string) => Number(id.split(':')[1]);

/** Devolve só a parte do vaso que muda. */
export function mudarItem(v: Vaso, id: string, parte: Partial<Ajuste>): Partial<Vaso> {
  if (id === 'nome') return { nome: { ...v.nome, ...escolher(parte, v.nome) } };
  if (id === 'logo') return { logo: v.logo && { ...v.logo, ...escolher(parte, v.logo) } };
  const n = indice(id);
  const trocar = <T extends object>(lista: T[]) =>
    lista.map((x, i) => (i === n ? { ...x, ...escolher(parte, x) } : x));
  return id.startsWith('foto') ? { fotos: trocar(v.fotos) } : { enfeites: trocar(v.enfeites) };
}
/** Ignora ajustes que o item não tem. */
const escolher = (parte: object, alvo: object) =>
  Object.fromEntries(Object.entries(parte).filter(([k]) => k in alvo));

export function tirarItem(v: Vaso, id: string): Vaso {
  if (id === 'nome') return { ...v, nome: { ...v.nome, texto: '' } };
  if (id === 'logo') return { ...v, logo: null };
  const n = indice(id);
  const sem = <T>(lista: T[]) => lista.filter((_, i) => i !== n);
  return id.startsWith('foto')
    ? { ...v, fotos: sem(v.fotos) }
    : { ...v, enfeites: sem(v.enfeites) };
}

const volta = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
export const podeDuplicar = (v: Vaso, id: string) =>
  id.startsWith('enfeite')
    ? v.enfeites.length < LIMITE_ENFEITES
    : id.startsWith('foto') && v.fotos.length < LIMITE_FOTOS;
export function duplicarItem(v: Vaso, id: string): Vaso {
  const n = indice(id);
  const ao_lado = <T extends Lugar>(x: T) => ({ ...x, angulo: volta(x.angulo + 40) });
  if (id.startsWith('foto')) return { ...v, fotos: [...v.fotos, ao_lado(v.fotos[n] as Foto)] };
  return { ...v, enfeites: [...v.enfeites, ao_lado(v.enfeites[n] as Enfeite)] };
}
/** Repete a figura em volta do vaso, com espaços iguais. */
export function repetirItem(v: Vaso, id: string, vezes: number): Vaso {
  const e = v.enfeites[indice(id)] as Enfeite;
  const copias = Array.from({ length: vezes - 1 }, (_, i) => ({
    ...e,
    par: false,
    angulo: volta(e.angulo + ((i + 1) * 360) / vezes),
  }));
  return { ...v, enfeites: [...v.enfeites, ...copias].slice(0, LIMITE_ENFEITES) };
}

export function comPeca(v: Vaso, peca: Peca, lugar: Lugar): Vaso {
  const naBorda = PECAS_DA_BORDA.includes(peca);
  const orelha = naBorda && peca !== 'aureola';
  const base: Partial<Enfeite> = ehSimbolo(peca)
    ? { tamanho: 45, relevo: 2.6 }
    : naBorda
      ? { tamanho: 28, proporcao: peca === 'orelha_longa' ? 2.2 : 1.1 }
      : peca.startsWith('faixa')
        ? { tamanho: 9, relevo: 3 }
        : peca === 'alca' || peca === 'bico'
          ? { tamanho: 24, relevo: 4.5, proporcao: peca === 'alca' ? 2.6 : 1.4 }
          : peca === 'bola'
            ? { tamanho: 16, relevo: 6 }
            : { tamanho: 24, relevo: 2.8, proporcao: peca === 'retangulo' ? 0.2 : 1 };
  const enfeite = esquemaEnfeite.parse({
    peca,
    ...base,
    angulo: orelha ? 38 : Math.round(lugar.angulo),
    altura: naBorda ? 100 : Math.round(lugar.altura),
    par: orelha,
  });
  return { ...v, enfeites: [...v.enfeites, enfeite].slice(-LIMITE_ENFEITES) };
}
