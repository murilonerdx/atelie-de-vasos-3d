import { type CorDisponivel, FAIXAS, type Vaso } from '@atelie/contratos';
import {
  alturaDoCorpo,
  montarPlanta,
  type Planta,
  raioEnvelope,
  raioInterno,
  raioNominal,
  superficie,
  TAU,
} from '@atelie/nucleo';
import { Line, OrbitControls } from '@react-three/drei';
import { Canvas, type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  type Group,
  type Mesh,
  Plane,
  Raycaster,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three';
import type { OrbitControls as Controles } from 'three-stdlib';
import type { Montagem, Superficie } from '../geometria/trabalhador.ts';
import { type RefPalco, useEstudio } from './Estudio.tsx';
import { useEditor } from './estado.ts';
import { type Item, listarItens, mudarItem } from './itens.ts';

export type Visao = 'livre' | 'frente' | 'atras' | 'cima' | 'fundo';

const DIRECOES: Record<Visao, [number, number, number]> = {
  livre: [0.28, -1, 0.42],
  frente: [0, -1, 0.02],
  atras: [0, 1, 0.02],
  cima: [0, -0.02, 1],
  fundo: [0.15, -0.55, -0.95],
};
const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const BRILHO = {
  fosco: { roughness: 0.72, metalness: 0 },
  marmore: { roughness: 0.5, metalness: 0 },
  brilhante: { roughness: 0.3, metalness: 0.05 },
  metalico: { roughness: 0.34, metalness: 0.35 },
};

/** Tom de cada ponto: fio de duas cores muda com a altura; mármore tem veios. */
function pintar(posicoes: Float32Array, cor: CorDisponivel) {
  if (!cor.hex2 && cor.acabamento !== 'marmore') return null;
  const [a, b] = [new Color(cor.hex), new Color(cor.hex2 ?? '#77797d')];
  let topo = 1;
  for (let i = 2; i < posicoes.length; i += 3) topo = Math.max(topo, posicoes[i] as number);
  const tons = new Float32Array(posicoes.length);
  const mistura = new Color();
  for (let i = 0; i < posicoes.length; i += 3) {
    const [x, y, z] = posicoes.subarray(i, i + 3) as unknown as [number, number, number];
    const veio = Math.sin(
      x * 0.09 + z * 0.13 + 3 * Math.sin(y * 0.07 + z * 0.05) + 2 * Math.sin(x * 0.05),
    );
    const parte = cor.hex2 ? z / topo : 0.75 * Math.max(0, 1 - Math.abs(veio) * 5);
    mistura.lerpColors(a, b, Math.min(1, Math.max(0, parte))).toArray(tons, i);
  }
  return tons;
}

function Peca({
  superficie,
  cor,
  z = 0,
}: {
  superficie: Superficie;
  cor: CorDisponivel;
  z?: number;
}) {
  const geometria = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(superficie.posicoes, 3));
    g.setAttribute('normal', new BufferAttribute(superficie.normais, 3));
    const tons = pintar(superficie.posicoes, cor);
    if (tons) g.setAttribute('color', new BufferAttribute(tons, 3));
    return g;
  }, [superficie, cor]);
  const pintada = geometria.hasAttribute('color');
  useEffect(() => () => geometria.dispose(), [geometria]);
  return (
    <mesh geometry={geometria} position={[0, 0, z]} castShadow receiveShadow>
      <meshStandardMaterial
        key={String(pintada)}
        color={pintada ? '#ffffff' : cor.hex}
        vertexColors={pintada}
        {...BRILHO[cor.acabamento ?? 'fosco']}
      />
    </mesh>
  );
}

const COR_FIXA = new Map<string, CorDisponivel>();
const corFixa = (hex: string) => {
  const c = COR_FIXA.get(hex) ?? { nome: '', hex };
  COR_FIXA.set(hex, c);
  return c;
};

/** Planta de exemplo, só para mostrar o vaso em uso. */
function PlantaNoVaso({ planta, raio, z }: { planta: Planta; raio: number; z: number }) {
  const boca = Math.round(raio);
  const partes = useMemo(
    () =>
      montarPlanta(planta, boca).map(({ cor, malha }) => ({ cor, superficie: superficie(malha) })),
    [planta, boca],
  );
  return partes.map((p) => (
    <Peca key={p.cor} superficie={p.superficie} cor={corFixa(p.cor)} z={z} />
  ));
}

/** Régua em centímetros, de pé ao lado do vaso. */
function Regua({ alturaMm, x }: { alturaMm: number; x: number }) {
  const cm = Math.ceil(alturaMm / 10) + 1;
  const textura = useMemo(() => {
    const tela = document.createElement('canvas');
    const passo = Math.min(64, Math.floor(2048 / cm));
    tela.width = passo * 2;
    tela.height = passo * cm;
    const c = tela.getContext('2d') as CanvasRenderingContext2D;
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, tela.width, tela.height);
    c.fillStyle = '#17302a';
    c.font = `600 ${passo * 0.52}px "Figtree Variable", sans-serif`;
    c.textBaseline = 'middle';
    for (let mm = 0; mm < cm * 10; mm++) {
      const y = tela.height - (mm * passo) / 10;
      const l = mm % 10 === 0 ? 0.8 : mm % 5 === 0 ? 0.55 : 0.32;
      c.fillRect(0, y - passo * 0.02, passo * l, Math.max(1, passo * 0.04));
      if (mm % 10 === 0 && mm > 0) c.fillText(String(mm / 10), passo * 0.95, y);
    }
    const t = new CanvasTexture(tela);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [cm]);
  useEffect(() => () => textura.dispose(), [textura]);
  return (
    <mesh position={[x + 10, 0, cm * 5]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[20, cm * 10]} />
      <meshBasicMaterial map={textura} side={2} />
    </mesh>
  );
}

const ROSA = '#c2255c';
const GRAUS = 180 / Math.PI;
/** Ângulo 0 é a frente, que olha para o lado negativo do eixo y. */
const anguloDe = (x: number, y: number) => {
  const a = Math.atan2(y, x) * GRAUS + 90;
  return a > 180 ? a - 360 : a;
};

/** Parede simplificada: é nela que o cursor encosta, porque a peça pronta é pesada demais. */
function parede(vaso: Vaso) {
  const [voltas, niveis] = [72, 24];
  const pos: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= niveis; j++)
    for (let i = 0; i <= voltas; i++) {
      const [a, z] = [(i / voltas) * TAU, (j / niveis) * vaso.alturaMm];
      const r = raioEnvelope(vaso, z, a) + 1.5;
      pos.push(r * Math.cos(a), r * Math.sin(a), z);
      if (i === voltas || j === niveis) continue;
      const k = j * (voltas + 1) + i;
      indices.push(k, k + 1, k + voltas + 2, k, k + voltas + 2, k + voltas + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function Contorno({ item, vaso }: { item: Item; vaso: Vaso }) {
  const pontos = useMemo(() => {
    const z0 = (vaso.alturaMm * item.altura) / 100;
    const centro = (item.angulo - 90) / GRAUS;
    const R = raioEnvelope(vaso, z0, centro);
    const giro = (item.girar ?? 0) / GRAUS;
    return Array.from({ length: 65 }, (_, i) => {
      const t = (i / 64) * TAU;
      const [u, w] = [(item.largura / 2 + 3) * Math.cos(t), (item.alto / 2 + 3) * Math.sin(t)];
      const s = Math.min(3, Math.max(-3, (u * Math.cos(giro) - w * Math.sin(giro)) / R));
      const z = z0 + u * Math.sin(giro) + w * Math.cos(giro);
      const r = raioEnvelope(vaso, z, centro + s) + 5;
      return [r * Math.cos(centro + s), r * Math.sin(centro + s), z] as [number, number, number];
    });
  }, [item, vaso]);
  return <Line points={pontos} color={ROSA} lineWidth={3} depthTest={false} renderOrder={9} />;
}

type Alca = 'topo' | 'meio' | 'base' | 'altura';
const NOVA_MEDIDA: Record<Alca, (v: Vaso, lado: number, z: number) => Partial<Vaso>> = {
  topo: (_, lado) => ({ diametroTopoMm: naFaixa('diametroTopoMm', lado * 2) }),
  base: (_, lado) => ({ diametroBaseMm: naFaixa('diametroBaseMm', lado * 2) }),
  meio: (v, lado) => ({
    barrigaMm: naFaixa('barrigaMm', lado - (v.diametroTopoMm + v.diametroBaseMm) / 4),
  }),
  altura: (_, _lado, z) => ({ alturaMm: naFaixa('alturaMm', z) }),
};
const naFaixa = (
  campo: 'diametroTopoMm' | 'diametroBaseMm' | 'barrigaMm' | 'alturaMm',
  x: number,
) => Math.round(Math.min(FAIXAS[campo].max, Math.max(FAIXAS[campo].min, x)));

/** Tudo que se pega com o cursor em cima do vaso: figuras, nome, logo, fotos e medidas. */
function Mexer({
  vaso,
  base,
  ativo,
  palco,
  controles,
}: {
  vaso: Vaso;
  /** Altura em que o vaso começa, contando pratinho e corpo. */
  base: number;
  ativo: boolean;
  palco: RefPalco;
  controles: RefObject<Controles | null>;
}) {
  const { camera, gl, invalidate } = useThree();
  const alvo = useRef<Mesh>(null);
  const alcas = useRef<Group>(null);
  const { escolhido } = useEstudio();
  const geometria = useMemo(() => parede(vaso), [vaso]);
  useEffect(() => () => geometria.dispose(), [geometria]);
  const itens = listarItens(vaso);
  const item = itens.find((i) => i.id === escolhido);

  const raioDe = (x: number, y: number) => {
    const q = gl.domElement.getBoundingClientRect();
    const raio = new Raycaster();
    raio.setFromCamera(
      new Vector2(((x - q.left) / q.width) * 2 - 1, 1 - ((y - q.top) / q.height) * 2),
      camera,
    );
    const dentro = x >= q.left && x <= q.right && y >= q.top && y <= q.bottom;
    return { raio, dentro };
  };
  const tocar = (x: number, y: number) => {
    const { raio, dentro } = raioDe(x, y);
    const p = dentro && alvo.current && raio.intersectObject(alvo.current)[0]?.point;
    if (!p) return null;
    const altura = ((p.z - base) / useEditor.getState().vaso.alturaMm) * 100;
    return { angulo: anguloDe(p.x, p.y), altura: Math.min(100, Math.max(0, altura)) };
  };
  useEffect(() => {
    palco.current = {
      tocar,
      frente: () => Math.round(anguloDe(camera.position.x, camera.position.y)),
    };
    return () => {
      palco.current = null;
    };
  });

  /** Segue o cursor até soltar. A câmera fica parada enquanto isso. */
  const seguir = (mover: (e: PointerEvent) => void) => {
    if (controles.current) controles.current.enabled = false;
    const soltar = () => {
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', soltar);
      removeEventListener('pointercancel', soltar);
      if (controles.current) controles.current.enabled = true;
    };
    addEventListener('pointermove', mover);
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', soltar);
  };
  /** Item debaixo do cursor. Quando há vários, o menor, que costuma estar por cima. */
  const achar = (x: number, y: number) => {
    const onde = tocar(x, y);
    if (!onde) return null;
    const W = (vaso.diametroTopoMm + vaso.diametroBaseMm) / 2;
    const perto = itens.filter((i) => {
      const da = ((onde.angulo - i.angulo + 540) % 360) - 180;
      const dx = (Math.abs(da) / 360) * Math.PI * W;
      const dz = (Math.abs(onde.altura - i.altura) / 100) * vaso.alturaMm;
      return dx < i.largura / 2 + 2 && dz < i.alto / 2 + 2;
    });
    const menor = perto.sort((a, b) => a.largura * a.alto - b.largura * b.alto)[0];
    return menor ? { item: menor, onde } : null;
  };
  const pegarItem = (e: ThreeEvent<PointerEvent>) => {
    if (!ativo || e.nativeEvent.button !== 0) return;
    const achado = achar(e.nativeEvent.clientX, e.nativeEvent.clientY);
    useEstudio.setState({ escolhido: achado?.item.id ?? null });
    if (!achado) return;
    e.stopPropagation();
    const { item: pego, onde } = achado;
    const [da, dz] = [pego.angulo - onde.angulo, pego.altura - onde.altura];
    seguir((m) => {
      const novo = tocar(m.clientX, m.clientY);
      if (!novo) return;
      const [min, max] = pego.faixas.altura ?? [pego.altura, pego.altura];
      const s = useEditor.getState();
      const angulo = Math.round(((novo.angulo + da + 540) % 360) - 180);
      const altura = Math.round(Math.min(max, Math.max(min, novo.altura + dz)));
      const muda = { ...(pego.faixas.angulo && { angulo }), ...(pego.faixas.altura && { altura }) };
      s.mudar(mudarItem(s.vaso, pego.id, muda), `mover ${pego.id}`);
    });
  };
  const pegarAlca = (qual: Alca) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const normal = new Vector3(camera.position.x, camera.position.y, 0).normalize();
    const plano = new Plane(normal, 0);
    const lado = new Vector3(-normal.y, normal.x, 0);
    const em = (x: number, y: number) => {
      const p = raioDe(x, y).raio.ray.intersectPlane(plano, new Vector3());
      return p && { lado: p.dot(lado), z: p.z - base };
    };
    const inicio = em(e.nativeEvent.clientX, e.nativeEvent.clientY);
    if (!inicio) return;
    const v0 = useEditor.getState().vaso;
    const lado0 = { topo: v0.diametroTopoMm / 2, base: v0.diametroBaseMm / 2, altura: 0 };
    const r0 = qual === 'meio' ? raioNominal({ ...v0, silhueta: 'simples' }, 0.5) : lado0[qual];
    seguir((m) => {
      const p = em(m.clientX, m.clientY);
      if (!p) return;
      const novo = NOVA_MEDIDA[qual](v0, r0 + p.lado - inicio.lado, v0.alturaMm + p.z - inicio.z);
      useEditor.getState().mudar(novo, `alca ${qual}`);
    });
  };
  // As bolinhas ficam sempre do lado direito de quem olha.
  useFrame(() => {
    if (alcas.current)
      alcas.current.rotation.z = Math.atan2(camera.position.y, camera.position.x) + Math.PI / 2;
  });
  useEffect(() => invalidate());

  const H = vaso.alturaMm;
  const folga = 9;
  const lugares: Record<Alca, [number, number]> = {
    topo: [vaso.diametroTopoMm / 2 + folga, H],
    meio: [raioNominal(vaso, 0.5) + folga, H / 2],
    base: [vaso.diametroBaseMm / 2 + folga, 4],
    altura: [0, H + 14],
  };
  return (
    <group position={[0, 0, base]}>
      <mesh
        ref={alvo}
        geometry={geometria}
        onPointerDown={pegarItem}
        onPointerMove={(e) => {
          if (e.nativeEvent.buttons || !ativo) return;
          const em = achar(e.nativeEvent.clientX, e.nativeEvent.clientY);
          gl.domElement.style.cursor = em ? 'move' : '';
        }}
        onPointerLeave={() => {
          gl.domElement.style.cursor = '';
        }}
      >
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {ativo && item && <Contorno item={item} vaso={vaso} />}
      {ativo && (
        <group ref={alcas}>
          {(Object.keys(lugares) as Alca[]).map((qual) => (
            <mesh
              key={qual}
              position={[lugares[qual][0], 0, lugares[qual][1]]}
              renderOrder={10}
              onPointerDown={pegarAlca(qual)}
              onPointerOver={() => {
                gl.domElement.style.cursor = qual === 'altura' ? 'ns-resize' : 'ew-resize';
              }}
              onPointerOut={() => {
                gl.domElement.style.cursor = '';
              }}
            >
              <sphereGeometry args={[Math.max(3.4, H * 0.036), 20, 14]} />
              <meshBasicMaterial color={ROSA} depthTest={false} transparent />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

function Camera({
  controles,
  parada,
  raio,
  largura,
  altura,
  visao,
}: {
  controles: RefObject<Controles | null>;
  /** No Estúdio o vaso não gira sozinho. */
  parada: boolean;
  raio: number;
  /** Metade da largura do que aparece, contando a régua. */
  largura: number;
  altura: number;
  visao: Visao;
}) {
  const { camera, size, invalidate } = useThree();
  const [girando, setGirando] = useState(() => !semMovimento());
  // Muda a distância só quando o tamanho muda bastante, para o vaso não "pular" ao arrastar.
  const abertura = Math.tan((14 * Math.PI) / 180);
  // Em cima e embaixo ficam textos e botões: a peça usa a parte livre do meio.
  const livre = Math.max(0.5, 1 - 100 / size.height);
  const vertical =
    visao === 'cima' || visao === 'fundo'
      ? raio * 1.15
      : altura / 2 + raio * (visao === 'livre' ? 0.42 : 0.05);
  const distancia =
    Math.max(vertical / livre, (largura * 1.08) / (size.width / size.height)) / abertura +
    raio * 0.6;
  const faixa = Math.ceil(distancia / 40) * 40;
  const meio = altura / 2;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a altura exata não deve mover a câmera
  useEffect(() => {
    const c = controles.current;
    if (!c) return;
    const d = new Vector3(...DIRECOES[visao]).normalize();
    c.target.set(0, 0, meio);
    camera.position.copy(d.multiplyScalar(faixa)).add(c.target);
    c.update();
    invalidate();
  }, [visao, faixa, size.width, size.height, camera, invalidate]);

  return (
    <OrbitControls
      ref={controles}
      enablePan={false}
      minDistance={60}
      maxDistance={1600}
      autoRotate={girando && !parada && visao === 'livre'}
      autoRotateSpeed={0.9}
      onStart={() => setGirando(false)}
    />
  );
}

export default function CenaVaso({
  montagem,
  vaso,
  cor,
  visao,
  cortado,
  companhia,
  planta,
  editado,
  estudio,
  palco,
}: {
  montagem: Montagem;
  vaso: Vaso;
  cor: CorDisponivel;
  visao: Visao;
  cortado: boolean;
  companhia: boolean;
  planta: Planta;
  /** O vaso como a pessoa acabou de mudar, antes de o desenho novo ficar pronto. */
  editado: Vaso;
  estudio: boolean;
  palco: RefPalco;
}) {
  const controles = useRef<Controles>(null);
  const z = montagem.pratinho ? vaso.fundoMm + 2 : 0;
  const raio = Math.max(
    montagem.medidas ? montagem.medidas.vaso.larguraMm / 2 : raioNominal(vaso, 1),
    montagem.pratinho ? (montagem.medidas?.pratinho?.larguraMm ?? 0) / 2 : 0,
  );
  const acompanhado = companhia && !cortado && visao !== 'fundo';
  const altura = montagem.medidas?.vaso.alturaMm ?? vaso.alturaMm;
  const corpo = alturaDoCorpo(vaso);
  const topo = Math.max(altura, corpo + vaso.alturaMm + (acompanhado ? 20 : 0)) + z;
  return (
    <Canvas
      shadows
      frameloop="demand"
      dpr={[1, 2]}
      camera={{ up: [0, 0, 1], fov: 28, near: 5, far: 4000, position: [100, -400, 200] }}
      // O navegador continua rolando a página se o dedo começar fora do vaso.
      style={{ touchAction: 'none' }}
      aria-hidden="true"
    >
      <hemisphereLight args={['#ffffff', '#a9b8b0', 1.5]} />
      <directionalLight
        position={[-260, -320, 420]}
        intensity={2.1}
        color="#fff4e2"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-220}
        shadow-camera-right={220}
        shadow-camera-top={260}
        shadow-camera-bottom={-220}
        shadow-camera-far={1200}
        shadow-bias={-0.0006}
        shadow-normalBias={1.5}
        shadow-radius={5}
      />
      {montagem.vaso && <Peca superficie={montagem.vaso} cor={cor} z={z} />}
      {montagem.pratinho && <Peca superficie={montagem.pratinho} cor={cor} />}
      {acompanhado && (
        <>
          <PlantaNoVaso
            planta={planta}
            raio={raioInterno(vaso, 1 - 8 / vaso.alturaMm) - 0.3}
            z={z + corpo + vaso.alturaMm - 8}
          />
          <Regua alturaMm={corpo + vaso.alturaMm + z} x={raio + 12} />
        </>
      )}
      {visao !== 'fundo' && (
        <mesh position={[0, 0, -0.2]} receiveShadow>
          <circleGeometry args={[900, 48]} />
          <shadowMaterial opacity={0.2} />
        </mesh>
      )}
      <Mexer
        vaso={editado}
        base={z + corpo}
        ativo={estudio && !cortado && visao !== 'fundo'}
        palco={palco}
        controles={controles}
      />
      <Camera
        controles={controles}
        parada={estudio}
        raio={raio}
        largura={acompanhado ? raio + 34 : raio}
        altura={topo}
        visao={visao}
      />
    </Canvas>
  );
}
