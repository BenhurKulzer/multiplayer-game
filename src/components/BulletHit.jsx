import { memo, useEffect, useMemo, useRef } from "react";

import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  Color,
  MathUtils,
  MeshBasicMaterial,
  Object3D,
  Vector3,
} from "three";

const hitColor = new Color("red");
hitColor.multiplyScalar(4);

const hitGeometry = new BoxGeometry(0.1, 0.1, 0.1);
const hitMaterial = new MeshBasicMaterial({
  toneMapped: false,
  color: hitColor,
});

// Shared scratch object for zero-allocation instance matrix updates
const dummy = new Object3D();

export const BulletHit = memo(({ id, nb = 8, position, onEnded }) => {
  const meshRef = useRef();

  const particles = useMemo(
    () =>
      Array.from({ length: nb }, () => ({
        current: new Vector3(0, 0, 0),
        target: new Vector3(
          MathUtils.randFloat(-0.7, 0.7),
          MathUtils.randFloat(-0.4, 0.7),
          MathUtils.randFloat(-0.7, 0.7)
        ),
        scale: 1,
        speed: MathUtils.randFloat(0.28, 0.58),
      })),
    [nb]
  );

  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  useEffect(() => {
    const timer = setTimeout(() => {
      onEndedRef.current?.(id);
    }, 380);
    return () => clearTimeout(timer);
  }, [id]);

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const delta = Math.min(rawDelta, 0.05);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.scale = Math.max(0, p.scale - p.speed * delta * 8.5);
      p.current.lerp(p.target, Math.min(1, p.speed * delta * 15));
      dummy.position.copy(p.current);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      position={[position.x, position.y, position.z]}
      args={[hitGeometry, hitMaterial, nb]}
      frustumCulled={false}
    />
  );
});
