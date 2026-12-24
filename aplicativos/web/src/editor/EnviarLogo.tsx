import { comLogo } from '@atelie/contratos';
import { type ImagemRgba, tracarLogo } from '@atelie/nucleo';
import { useId, useRef, useState } from 'react';
import { Aviso, Botao } from '../componentes/basicos.tsx';
import { useEditor } from './estado.ts';

const LADO_MAXIMO = 500;

async function lerImagem(arquivo: File): Promise<ImagemRgba> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // Um SVG pode não dizer o próprio tamanho.
    const [w, h] = [img.naturalWidth || LADO_MAXIMO, img.naturalHeight || LADO_MAXIMO];
    const f = LADO_MAXIMO / Math.max(w, h);
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(w * f));
    tela.height = Math.max(1, Math.round(h * f));
    const c = tela.getContext('2d') as CanvasRenderingContext2D;
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, tela.width, tela.height);
    const {
      width: largura,
      height: altura,
      data: rgba,
    } = c.getImageData(0, 0, tela.width, tela.height);
    return { largura, altura, rgba };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A imagem não sai do aparelho: só o contorno dela entra no desenho do vaso. */
export function EnviarLogo({ aoMostrar }: { aoMostrar: () => void }) {
  const { vaso, trocar, mudar } = useEditor();
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [imagem, setImagem] = useState<ImagemRgba | null>(null);
  const [inverter, setInverter] = useState(false);
  const [erro, setErro] = useState('');

  const usar = (img: ImagemRgba, trocado: boolean) => {
    const contornos = tracarLogo(img, { inverter: trocado });
    if (!contornos) {
      setErro('Não achei um desenho nessa imagem. Use uma logo escura em fundo claro.');
      return;
    }
    setErro('');
    trocar(comLogo(vaso, contornos));
    aoMostrar();
  };
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-semibold">
        Logo ou desenho em relevo
      </label>
      <input
        ref={campo}
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="sr-only"
        tabIndex={-1}
        onChange={async (e) => {
          const arquivo = e.target.files?.[0];
          e.target.value = '';
          if (!arquivo) return;
          try {
            const img = await lerImagem(arquivo);
            setImagem(img);
            setInverter(false);
            usar(img, false);
          } catch {
            setErro('Não consegui abrir essa imagem. Tente um arquivo PNG ou JPG.');
          }
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => campo.current?.click()} className="flex-1">
          {vaso.logo ? 'Trocar imagem' : 'Escolher imagem'}
        </Botao>
        {vaso.logo && <Botao onClick={() => trocar(comLogo(vaso, null))}>Tirar logo</Botao>}
      </div>
      {vaso.logo && imagem && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={inverter}
            onChange={(e) => {
              setInverter(e.target.checked);
              usar(imagem, e.target.checked);
            }}
            className="size-6 accent-texto"
          />
          Trocar o que fica alto
        </label>
      )}
      {vaso.logo && (
        <div>
          <label htmlFor={`${id}-t`}>Tamanho da logo</label>
          <input
            id={`${id}-t`}
            type="range"
            min={15}
            max={90}
            value={vaso.logo.tamanho}
            onChange={(e) =>
              vaso.logo &&
              mudar({ logo: { ...vaso.logo, tamanho: Number(e.target.value) } }, 'logo.tamanho')
            }
            className="deslizante w-full"
            style={
              { '--parte': `${((vaso.logo.tamanho - 15) / 75) * 100}%` } as React.CSSProperties
            }
          />
        </div>
      )}
      <p className="text-14 text-suave">
        Funciona melhor com desenho simples, de uma cor só. Use imagens suas.
      </p>
      {erro && <Aviso tipo="reprovado">{erro}</Aviso>}
    </div>
  );
}
