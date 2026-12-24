import type { Vaso } from '@atelie/contratos';
import { alturaDoCorpo, raioInterno, raioNominal } from '@atelie/nucleo';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  type InstancedMesh,
  Object3D,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { OrbitControls as Controles } from 'three-stdlib';
import type { Montagem, Superficie } from '../geometria/trabalhador.ts';

export type Visao = 'livre' | 'frente' | 'atras' | 'cima' | 'fundo';

const DIRECOES: Record<Visao, [number, number, number]> = {
  livre: [0.28, -1, 0.42],
  frente: [0, -1, 0.02],
  atras: [0, 1, 0.02],
  cima: [0, -0.02, 1],
  fundo: [0.15, -0.55, -0.95],
};
const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function Peca({ superficie, cor, z = 0 }: { superficie: Superficie; cor: string; z?: number }) {
  const geometria = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(superficie.posicoes, 3));
    g.setAttribute('normal', new BufferAttribute(superficie.normais, 3));
    return g;
  }, [superficie]);
  useEffect(() => () => geometria.dispose(), [geometria]);
  return (
    <mesh geometry={geometria} position={[0, 0, z]} castShadow receiveShadow>
      <meshStandardMaterial color={cor} roughness={0.72} />
    </mesh>
  );
}

/** Suculenta simples: rosetas de folhas gordinhas, só para dar noção de tamanho. */
function Suculenta({ raio, z }: { raio: number; z: number }) {
  const ref = useRef<InstancedMesh>(null);
  const folhas = 46;
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    const R = Math.min(raio * 0.86, 46);
    for (let i = 0; i < folhas; i++) {
      const f = i / (folhas - 1); // 0 = folha de fora, 1 = miolo
      const a = i * 2.39996;
      const d = R * (0.62 - 0.56 * f);
      const abre = 0.2 + 1.15 * f;
      const tam = R * (0.42 - 0.24 * f);
      o.position.set(Math.cos(a) * d, Math.sin(a) * d, R * (0.1 + 0.34 * f));
      o.rotation.set(0, 0, 0);
      o.rotateZ(a);
      o.rotateY(-abre);
      o.scale.set(tam, tam * 0.46, tam * 0.2);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, new Color('#5f8f6b').lerp(new Color('#b9d3a4'), f));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    invalidate();
  }, [raio, invalidate]);
  return (
    <group position={[0, 0, z]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <cylinderGeometry args={[raio, raio, 1.5, 48]} />
        <meshStandardMaterial color="#5b4636" roughness={1} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, folhas]} castShadow>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial roughness={0.55} />
      </instancedMesh>
    </group>
  );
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

function Camera({
  raio,
  largura,
  altura,
  visao,
}: {
  raio: number;
  /** Metade da largura do que aparece, contando a régua. */
  largura: number;
  altura: number;
  visao: Visao;
}) {
  const { camera, size, invalidate } = useThree();
  const controles = useRef<Controles>(null);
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
      autoRotate={girando && visao === 'livre'}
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
}: {
  montagem: Montagem;
  vaso: Vaso;
  cor: string;
  visao: Visao;
  cortado: boolean;
  companhia: boolean;
}) {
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
          <Suculenta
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
      <Camera raio={raio} largura={acompanhado ? raio + 34 : raio} altura={topo} visao={visao} />
    </Canvas>
  );
}
