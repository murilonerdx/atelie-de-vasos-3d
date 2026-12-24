import Module from 'manifold-3d';

/** Motor de sólidos (WebAssembly). No navegador, informe de onde baixar o arquivo `.wasm`. */
export async function carregarMotor(urlWasm?: string) {
  const motor = await Module(urlWasm ? { locateFile: () => urlWasm } : undefined);
  motor.setup();
  return motor;
}
export type Motor = Awaited<ReturnType<typeof carregarMotor>>;
export type Solido = InstanceType<Motor['Manifold']>;

/** Cópia simples de um sólido, livre da memória do motor. Milímetros, Z para cima. */
export interface Malha {
  vertices: Float32Array;
  triangulos: Uint32Array;
  volumeMm3: number;
  /** Quantos túneis atravessam a peça. */
  furos: number;
  corpos: number;
  fechado: boolean;
}

export function extrairMalha(solido: Solido): Malha {
  const { vertProperties, triVerts, numProp } = solido.getMesh();
  let vertices = vertProperties;
  if (numProp !== 3) {
    vertices = new Float32Array((vertProperties.length / numProp) * 3);
    for (let i = 0, j = 0; i < vertProperties.length; i += numProp)
      for (let k = 0; k < 3; k++) vertices[j++] = vertProperties[i + k] as number;
  }
  const partes = solido.decompose();
  const corpos = partes.length;
  for (const p of partes) p.delete();
  return {
    vertices: vertices.slice(),
    triangulos: triVerts.slice(),
    volumeMm3: solido.volume(),
    furos: solido.genus(),
    corpos,
    fechado: solido.status() === 'NoError' && !solido.isEmpty(),
  };
}

type Descartavel = { delete(): void };
export type Guardar = <S extends Descartavel>(s: S) => S;

/** Guarda os sólidos intermediários e libera todos no fim: o motor não tem coleta de lixo. */
export function comLimpeza<T>(fn: (guardar: Guardar) => T): T {
  const usados = new Set<Descartavel>();
  try {
    return fn((s) => {
      usados.add(s);
      return s;
    });
  } finally {
    for (const s of usados) s.delete();
  }
}
