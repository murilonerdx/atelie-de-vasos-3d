import { dobrarCaixa, type Molde } from '@atelie/nucleo';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  type PerspectiveCamera,
  Vector3,
} from 'three';

function Enquadrar({ raio }: { raio: number }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  useEffect(() => {
    const abertura = Math.tan(((camera.fov / 2) * Math.PI) / 180) * Math.min(1, width / height);
    camera.position.copy(
      new Vector3(0.62, 0.62, 1).normalize().multiplyScalar((raio / abertura) * 1.02),
    );
    camera.near = raio / 50;
    camera.far = raio * 30;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, raio, width, height]);
  return null;
}

function Faces({ molde, fechada }: { molde: Molde; fechada: number }) {
  const faces = useMemo(
    () =>
      dobrarCaixa(molde, fechada).map(({ id, cola, vertices, triangulos }) => {
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(vertices, 3));
        g.setIndex(new BufferAttribute(triangulos, 1));
        const solta = g.toNonIndexed();
        g.dispose();
        solta.computeVertexNormals();
        return { id, cola, geometria: solta };
      }),
    [molde, fechada],
  );
  useEffect(
    () => () => {
      for (const f of faces) f.geometria.dispose();
    },
    [faces],
  );
  return faces.map((f) => (
    <mesh key={f.id} geometry={f.geometria}>
      <meshStandardMaterial
        color={f.cola ? '#8c6a42' : '#c89a63'}
        roughness={0.95}
        side={DoubleSide}
      />
    </mesh>
  ));
}

export default function CenaCaixa({
  molde,
  fechada,
  vaso,
}: {
  molde: Molde;
  fechada: number;
  vaso: { larguraMm: number; profundidadeMm: number; alturaMm: number; folgaMm: number };
}) {
  const { centro, cima } = molde.fundo;
  const r = Math.max(vaso.larguraMm, vaso.profundidadeMm) / 2;
  // O enquadramento caminha do papelão aberto para a caixa montada.
  const aberto = Math.hypot(molde.larguraMm, molde.alturaMm) / 2;
  const { fora } = molde;
  const montada = Math.hypot(fora.larguraMm, fora.profundidadeMm, fora.alturaMm) / 2;
  const raio = aberto + (montada * 1.25 - aberto) * fechada;
  const alvo =
    cima === 'y'
      ? [centro[0], centro[1] + fora.alturaMm / 2, centro[2]]
      : [centro[0], centro[1], centro[2] + fora.alturaMm / 2];
  const meio = [molde.larguraMm / 2, molde.alturaMm / 2, 0];
  const foco = meio.map((m, i) => -(m + ((alvo[i] as number) - m) * fechada)) as [
    number,
    number,
    number,
  ];
  return (
    <Canvas dpr={[1, 2]} camera={{ fov: 30 }} aria-label="Caixa em 3D" role="img">
      <Enquadrar raio={raio} />
      <hemisphereLight args={['#ffffff', '#8f8676', 1.5]} />
      <directionalLight position={[2, 4, 3]} intensity={1.9} />
      <directionalLight position={[-3, 1, 2]} intensity={0.5} />
      <group rotation={cima === 'z' ? [-Math.PI / 2, 0, 0] : [0, 0, 0]}>
        <group position={foco}>
          <Faces molde={molde} fechada={fechada} />
          {fechada > 0.15 && (
            <group position={centro} rotation={cima === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]}>
              <mesh
                position={[0, vaso.folgaMm + vaso.alturaMm / 2, 0]}
                scale={[1, 1, Math.min(vaso.larguraMm, vaso.profundidadeMm) / (2 * r)]}
              >
                <cylinderGeometry args={[r, r * 0.8, vaso.alturaMm, 48]} />
                <meshStandardMaterial color="#b9623f" roughness={0.7} />
              </mesh>
            </group>
          )}
        </group>
      </group>
      <OrbitControls enablePan={false} enableZoom={false} />
    </Canvas>
  );
}
