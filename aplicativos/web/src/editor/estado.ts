import { esquemaVaso, type Material, type Vaso } from '@atelie/contratos';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const LIMITE_HISTORICO = 100;
/** Mudanças seguidas no mesmo controle viram um passo só no desfazer. */
const JUNTAR_MS = 700;

interface Estado {
  vaso: Vaso;
  cor: string;
  material: Material | '';
  /** Vaso salvo que está sendo editado pelo artesão. */
  salvo: { id: string; nome: string; publicado: boolean } | null;
  passado: Vaso[];
  futuro: Vaso[];
  ultimo: { chave: string; quando: number };
  mudar: (parte: Partial<Vaso>, chave: string) => void;
  trocar: (vaso: Vaso) => void;
  abrir: (x: Pick<Estado, 'vaso'> & Partial<Pick<Estado, 'cor' | 'salvo'>>) => void;
  desfazer: () => void;
  refazer: () => void;
}

export const useEditor = create<Estado>()(
  persist(
    (set) => ({
      vaso: esquemaVaso.parse({}),
      cor: '',
      material: '',
      salvo: null,
      passado: [],
      futuro: [],
      ultimo: { chave: '', quando: 0 },
      mudar: (parte, chave) =>
        set((e) => {
          const quando = Date.now();
          const junta = e.ultimo.chave === chave && quando - e.ultimo.quando < JUNTAR_MS;
          return {
            vaso: { ...e.vaso, ...parte },
            passado: junta ? e.passado : [...e.passado, e.vaso].slice(-LIMITE_HISTORICO),
            futuro: [],
            ultimo: { chave, quando },
          };
        }),
      trocar: (vaso) =>
        set((e) => ({
          vaso,
          passado: [...e.passado, e.vaso].slice(-LIMITE_HISTORICO),
          futuro: [],
          ultimo: { chave: '', quando: 0 },
        })),
      abrir: ({ vaso, cor, salvo = null }) =>
        set((e) => ({ vaso, cor: cor ?? e.cor, salvo, passado: [], futuro: [] })),
      desfazer: () =>
        set((e) => {
          const vaso = e.passado.at(-1);
          return vaso
            ? {
                vaso,
                passado: e.passado.slice(0, -1),
                futuro: [e.vaso, ...e.futuro],
                ultimo: { chave: '', quando: 0 },
              }
            : e;
        }),
      refazer: () =>
        set((e) => {
          const [vaso, ...futuro] = e.futuro;
          return vaso
            ? { vaso, futuro, passado: [...e.passado, e.vaso], ultimo: { chave: '', quando: 0 } }
            : e;
        }),
    }),
    {
      name: 'atelie-rascunho',
      version: 1,
      partialize: ({ vaso, cor, material, salvo }) => ({ vaso, cor, material, salvo }),
      // Rascunho antigo ou estragado não pode impedir a tela de abrir.
      merge: (guardado, atual) => {
        const g = (guardado ?? {}) as Partial<Estado>;
        const vaso = esquemaVaso.safeParse(g.vaso);
        return { ...atual, ...g, vaso: vaso.success ? vaso.data : atual.vaso };
      },
    },
  ),
);
