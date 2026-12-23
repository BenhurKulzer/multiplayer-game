import { memo, useEffect } from "react";

import { useGLTF } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";

const IGNORED_OBSTACLE_PREFIXES = [
  "Plane",
  "spawn_",
  "Debris_Papers",
  "BearTrap",
  "Landmine",
];

export const Map = memo(({ onObstaclesReady }) => {
  const map = useGLTF("models/map.glb");

  useEffect(() => {
    const obstacles = [];
    map.scene.traverse((child) => {
      if (!child.isMesh) return;

      const name = child.name || child.parent?.name || "";
      const isIgnored = IGNORED_OBSTACLE_PREFIXES.some((prefix) =>
        name.startsWith(prefix)
      );

      child.receiveShadow = true;
      child.castShadow = !isIgnored;

      if (!isIgnored) {
        obstacles.push(child);
      }
    });
    onObstaclesReady?.(obstacles);
  }, [map, onObstaclesReady]);

  return (
    <RigidBody colliders="trimesh" type="fixed">
      <primitive object={map.scene} />
      <CuboidCollider args={[25, 0.5, 25]} position={[0, -0.5, 0]} />
    </RigidBody>
  );
});

useGLTF.preload("models/map.glb");
