import { CATEGORIAS, MODELOS_DA_GALERIA } from '@atelie/contratos';
import { useState } from 'react';

type Categoria = keyof typeof CATEGORIAS;

/** Filtro por tipo, para achar um modelo sem rolar a lista toda. */
const COM_MODELOS = (Object.keys(CATEGORIAS) as Categoria[]).filter((c) =>
  MODELOS_DA_GALERIA.some((m) => m.categoria === c),
);

export function useFiltroModelos(inicial: Categoria = 'recortes') {
  const [tipo, setTipo] = useState<Categoria>(inicial);
  const filtro = (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">Tipo de modelo</legend>
      {COM_MODELOS.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={c === tipo}
          onClick={() => setTipo(c)}
          className="min-h-11 rounded-full border border-campo bg-superficie px-4 aria-pressed:border-texto aria-pressed:bg-texto aria-pressed:text-superficie"
        >
          {CATEGORIAS[c]}
        </button>
      ))}
    </fieldset>
  );
  return { filtro, modelos: MODELOS_DA_GALERIA.filter((m) => m.categoria === tipo) };
}
