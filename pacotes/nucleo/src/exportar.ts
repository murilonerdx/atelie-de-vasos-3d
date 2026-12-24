import { strToU8, zipSync } from 'fflate';
import type { Malha } from './motor.ts';

const escapar = (x: string) =>
  x.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string,
  );

export function exportar3MF({ vertices: v, triangulos: t }: Malha, titulo: string) {
  const vs: string[] = [];
  const ts: string[] = [];
  // Nove algarismos bastam para recuperar o mesmo número de 32 bits.
  const n = (i: number) => Number((v[i] as number).toPrecision(9));
  for (let i = 0; i < v.length; i += 3)
    vs.push(`<vertex x="${n(i)}" y="${n(i + 1)}" z="${n(i + 2)}"/>`);
  for (let i = 0; i < t.length; i += 3)
    ts.push(`<triangle v1="${t[i]}" v2="${t[i + 1]}" v3="${t[i + 2]}"/>`);
  const x = '<?xml version="1.0" encoding="UTF-8"?>';
  return zipSync({
    '[Content_Types].xml': strToU8(
      `${x}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`,
    ),
    '_rels/.rels': strToU8(
      `${x}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`,
    ),
    '3D/3dmodel.model': strToU8(
      `${x}<model unit="millimeter" xml:lang="pt-BR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${escapar(titulo)}</metadata><resources><object id="1" type="model"><mesh><vertices>${vs.join('')}</vertices><triangles>${ts.join('')}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`,
    ),
  });
}

export function exportarSTL({ vertices: v, triangulos: t }: Malha) {
  const n = t.length / 3;
  const buf = new DataView(new ArrayBuffer(84 + n * 50));
  buf.setUint32(80, n, true); // normais zeradas: o fatiador recalcula pela ordem dos vértices
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 3; k++)
      for (let e = 0; e < 3; e++)
        buf.setFloat32(
          84 + i * 50 + 12 + k * 12 + e * 4,
          v[(t[i * 3 + k] as number) * 3 + e] as number,
          true,
        );
  return new Uint8Array(buf.buffer);
}
