import { useEffect, useMemo, useRef } from "react";

import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Color, MathUtils, MeshBasicMaterial, Vector3 } from "three";

const hitColor = new Color("red");
hitColor.multiplyScalar(4);

const hitGeometry = new BoxGeometry(0.1, 0.1, 0.1);
const hitMaterial = new MeshBasicMaterial({
  toneMapped: false,
  color: hitColor,
});

const HitParticle = ({ target, speed }) => {
  const ref = useRef();

  useFrame((_, rawDelta) => {
    if (!ref.current) return;
    const delta = Math.min(rawDelta, 0.05);
    const nextScale = Math.max(0, ref.current.scale.x - speed * delta * 8);
    ref.current.scale.set(nextScale, nextScale, nextScale);
    ref.current.position.lerp(target, Math.min(1, speed * delta * 15));
  });

  return <mesh ref={ref} scale={1} geometry={hitGeometry} material={hitMaterial} />;
};

export const BulletHit = ({ nb = 10, position, onEnded }) => {
  const particles = useMemo(
    () =>
      Array.from({ length: nb }, () => ({
        target: new Vector3(
          MathUtils.randFloat(-0.7, 0.7),
          MathUtils.randFloat(-0.4, 0.7),
          MathUtils.randFloat(-0.7, 0.7)
        ),
        speed: MathUtils.randFloat(0.25, 0.55),
      })),
    [nb]
  );

  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  useEffect(() => {
    const timer = setTimeout(() => {
      onEndedRef.current?.();
    }, 420);
    return () => clearTimeout(timer);
  }, []);

  return (
    <group position={[position.x, position.y, position.z]}>
      {particles.map((particle, i) => (
        <HitParticle key={i} {...particle} />
      ))}
    </group>
  );
};
