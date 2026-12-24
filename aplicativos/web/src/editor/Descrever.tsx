import type { OpcaoVaso, RespostaIA, Vaso } from '@atelie/contratos';
import { useEffect, useState } from 'react';
import { api, mensagemDe } from '../api.ts';
import { Aviso, Botao, CAMPO } from '../componentes/basicos.tsx';
import { imagemDoVaso } from '../geometria/cliente.ts';
import { useEditor } from './estado.ts';

export function MiniaturaVaso({ vaso, hex, alt = '' }: { vaso: Vaso; hex: string; alt?: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let vivo = true;
    let criada = '';
    imagemDoVaso(vaso, hex, 240)
      .then((u) => {
        criada = u;
        if (vivo) setUrl(u);
        else URL.revokeObjectURL(u);
      })
      .catch(() => {});
    return () => {
      vivo = false;
      if (criada) URL.revokeObjectURL(criada);
    };
  }, [vaso, hex]);
  return url ? (
    <img src={url} alt={alt} className="aspect-square w-full object-contain" />
  ) : (
    <div className="aspect-square w-full" />
  );
}

/** Texto livre: cria três opções ou ajusta o vaso atual. */
export function Descrever({ hex }: { hex: string }) {
  const { vaso, trocar } = useEditor();
  const [texto, setTexto] = useState('');
  const [fazendo, setFazendo] = useState<'' | 'criar' | 'ajustar'>('');
  const [opcoes, setOpcoes] = useState<OpcaoVaso[]>([]);
  const [recado, setRecado] = useState('');
  const pronto = texto.trim().length >= 2 && !fazendo;

  const rodar = async (o: 'criar' | 'ajustar') => {
    setFazendo(o);
    setRecado('');
    try {
      if (o === 'criar') {
        const r = await api.enviar<RespostaIA>('/ia/opcoes', { texto });
        setOpcoes(r.opcoes);
        setRecado(r.observacao);
      } else {
        const r = await api.enviar<{ vaso: Vaso; mudou: boolean; observacao: string }>(
          '/ia/ajuste',
          { texto, vaso },
        );
        if (r.mudou) {
          trocar(r.vaso);
          setTexto('');
        }
        setRecado(r.observacao);
      }
    } catch (e) {
      setRecado(mensagemDe(e));
    }
    setFazendo('');
  };
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (pronto) rodar('criar');
      }}
    >
      <label htmlFor="descricao" className="font-titulo text-18 font-semibold">
        Descreva o vaso
      </label>
      <textarea
        id="descricao"
        rows={2}
        maxLength={400}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Exemplo: baixo e torcido, para suculenta"
        className={`${CAMPO} resize-y placeholder:text-suave`}
      />
      <div className="flex flex-wrap gap-2">
        <Botao type="submit" disabled={!pronto} className="flex-1">
          {fazendo === 'criar' ? 'Criando…' : 'Criar 3 opções'}
        </Botao>
        <Botao disabled={!pronto} onClick={() => rodar('ajustar')} className="flex-1">
          {fazendo === 'ajustar' ? 'Ajustando…' : 'Ajustar este'}
        </Botao>
      </div>
      <div aria-live="polite">{recado && <Aviso>{recado}</Aviso>}</div>
      {opcoes.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {opcoes.map((o) => (
            <li key={JSON.stringify(o.vaso)}>
              <button
                type="button"
                onClick={() => trocar(o.vaso)}
                aria-pressed={JSON.stringify(vaso) === JSON.stringify(o.vaso)}
                className="flex h-full w-full flex-col rounded-campo border border-campo bg-superficie p-1 text-left text-14 hover:border-texto aria-pressed:border-texto aria-pressed:ring-2 aria-pressed:ring-texto"
              >
                <MiniaturaVaso vaso={o.vaso} hex={hex} />
                <span className="p-1">{o.descricao}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
