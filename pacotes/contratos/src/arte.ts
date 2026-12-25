import { z } from 'zod';

/** Artes geradas por conta: a mesma semente sempre dá o mesmo desenho. */
export const ESTILOS_ARTE = {
  ramos: 'Ramos e folhas',
  flores: 'Flores',
  coral: 'Coral',
  mosaico: 'Pedrinhas',
  vitral: 'Vitral',
  cristais: 'Cristais',
  bolhas: 'Bolhas',
  ondas: 'Ondas do mar',
  escamas: 'Escamas',
  labirinto: 'Labirinto',
  trancado: 'Trançado',
  topografia: 'Mapa de montanhas',
  constelacao: 'Constelação',
  redemoinhos: 'Redemoinhos',
  areia: 'Areia ao vento',
  penas: 'Penas',
  colmeia: 'Colmeia',
  quadradinhos: 'Quadradinhos',
  patinhas: 'Patinhas',
  ceu: 'Lua e estrelas',
  cogumelos: 'Cogumelos',
  borboletas: 'Borboletas',
  croche: 'Crochê',
  azulejo: 'Azulejo português',
  babados: 'Camadas onduladas',
  cortes: 'Cortadinhos',
  losangos: 'Losangos lapidados',
  ziguezague: 'Zigue-zague',
  dobradura: 'Dobradura',
  leques: 'Leques',
} as const;
export type EstiloArte = keyof typeof ESTILOS_ARTE;

/** Como dois desenhos dividem o mesmo vaso. */
export const MISTURAS = {
  faixa: 'Faixa no meio',
  diagonal: 'Metade na diagonal',
  ondulado: 'Divisa ondulada',
  manchas: 'Manchas',
  janelas: 'Janelas redondas',
} as const;
export type Mistura = keyof typeof MISTURAS;

export const SEMENTE_MAXIMA = 999_999;

export const esquemaArte = z.strictObject({
  estilo: z.enum(Object.keys(ESTILOS_ARTE) as [EstiloArte]),
  semente: z.number().int().min(0).max(SEMENTE_MAXIMA).default(1),
  /** Tamanho do desenho: 1 é o normal. */
  escala: z.number().min(0.5).max(2).default(1),
  profundidadeMm: z.number().min(0.8).max(3).default(1.8),
  /** Quanto o desenho gira ao subir, em voltas do vaso. */
  inclinacao: z.number().min(-0.5).max(0.5).default(0),
  /** Segundo desenho, no mesmo vaso. `null` deixa a outra parte lisa. */
  mistura: z
    .strictObject({
      estilo: z.enum(Object.keys(ESTILOS_ARTE) as [EstiloArte]).nullable(),
      jeito: z.enum(Object.keys(MISTURAS) as [Mistura]),
    })
    .nullable()
    .default(null),
});
export type Arte = z.infer<typeof esquemaArte>;

/** Sorteio repetível: começa sempre igual para a mesma semente. */
export function sorteio(semente: number) {
  let a = (semente * 2654435761) >>> 0;
  const proximo = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    proximo,
    entre: (min: number, max: number) => min + (max - min) * proximo(),
    um: <T>(lista: readonly T[]) => lista[Math.floor(proximo() * lista.length)] as T,
    chance: (p: number) => proximo() < p,
    semente: () => Math.floor(proximo() * (SEMENTE_MAXIMA + 1)),
  };
}
export type Sorteio = ReturnType<typeof sorteio>;
