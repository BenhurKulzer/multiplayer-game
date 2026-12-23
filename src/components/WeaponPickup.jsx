import { memo, useMemo, useRef } from "react";

import { Billboard, Text, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  Box3,
  CircleGeometry,
  Group,
  MeshStandardMaterial,
  RingGeometry,
  Vector3,
} from "three";

import { getWeaponConfig } from "../gameConfig";

const TIER_COLORS = {
  strong: "#f59e0b",
  good: "#06b6d4",
  meme: "#cbd5e1",
};

const waterGunMaterial = new MeshStandardMaterial({
  color: "#0ea5e9",
  emissive: "#0284c7",
  emissiveIntensity: 0.35,
  roughness: 0.25,
});

const haloRingGeometry = new RingGeometry(0.58, 0.82, 20);
const haloDiscGeometry = new CircleGeometry(0.58, 20);

const TARGET_WEAPON_SIZE = 1.25;

export const WeaponPickup = memo(({ weapon, position }) => {
  const spinRef = useRef();
  const { nodes } = useGLTF("/models/Character_Soldier.gltf");
  const cfg = getWeaponConfig(weapon);
  const color = cfg.isWaterGun ? "#38bdf8" : TIER_COLORS[cfg.tier] || "#06b6d4";

  const weaponModel = useMemo(() => {
    const modelName = cfg.modelNode || weapon;
    const source = nodes[modelName];
    if (!source) return null;

    const cloned = source.clone(true);
    cloned.visible = true;
    cloned.position.set(0, 0, 0);
    cloned.rotation.set(0, 0, 0);
    cloned.scale.set(1, 1, 1);

    if (cfg.isWaterGun) {
      cloned.traverse((child) => {
        if (child.isMesh) {
          child.material = waterGunMaterial;
        }
      });
    }

    const wrapper = new Group();
    wrapper.add(cloned);
    wrapper.updateMatrixWorld(true);

    const box = new Box3().setFromObject(cloned);
    const size = new Vector3();
    const center = new Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = TARGET_WEAPON_SIZE / maxDim;

    cloned.position.set(-center.x, -center.y, -center.z);
    wrapper.scale.setScalar(scale);

    wrapper.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
      }
    });

    return wrapper;
  }, [nodes, weapon]);

  useFrame((state, rawDelta) => {
    if (!spinRef.current) return;
    const delta = Math.min(rawDelta, 0.05);
    spinRef.current.rotation.y += delta * 1.2;
    spinRef.current.position.y =
      0.75 + Math.sin(state.clock.elapsedTime * 2.8 + position.x) * 0.1;
  });

  return (
    <group position={[position.x, 0, position.z]}>
      {/* Ground halo */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.05} geometry={haloRingGeometry}>
        <meshBasicMaterial color={color} transparent opacity={0.85} />
      </mesh>

      {/* Soft inner glow disc */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.04} geometry={haloDiscGeometry}>
        <meshBasicMaterial color={color} transparent opacity={0.18} />
      </mesh>

      {/* Actual 3D weapon model from Character_Soldier.gltf */}
      <group ref={spinRef} position-y={0.75}>
        {weaponModel ? (
          <primitive object={weaponModel} />
        ) : (
          <mesh>
            <boxGeometry args={[0.55, 0.2, 0.2]} />
            <meshStandardMaterial color={color} />
          </mesh>
        )}
      </group>

      <Billboard position-y={1.5}>
        <Text fontSize={0.28} outlineWidth={0.03} outlineColor="#09090b">
          {cfg.label}
          <meshBasicMaterial color={color} />
        </Text>
      </Billboard>
    </group>
  );
});

useGLTF.preload("/models/Character_Soldier.gltf");
