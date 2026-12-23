import { memo, useEffect, useRef } from "react";

import { RigidBody, vec3 } from "@react-three/rapier";
import { BoxGeometry, MeshBasicMaterial } from "three";

import { playSound } from "../playerUtils";
import { WEAPON_OFFSET } from "./SoldierController";

const DEFAULT_BULLET_SPEED = 20;
const DEFAULT_BULLET_LIFETIME_MS = 2500;

const bulletGeometry = new BoxGeometry(0.05, 0.05, 0.5);
const bulletMaterialBlue = new MeshBasicMaterial({
  color: "#38bdf8",
  toneMapped: false,
});
bulletMaterialBlue.color.multiplyScalar(22);

const bulletMaterialRed = new MeshBasicMaterial({
  color: "#fb7185",
  toneMapped: false,
});
bulletMaterialRed.color.multiplyScalar(22);

const bulletMaterialWater = new MeshBasicMaterial({
  color: "#22d3ee",
  toneMapped: false,
});
bulletMaterialWater.color.multiplyScalar(10);

const bulletMaterialDefault = new MeshBasicMaterial({
  color: "hotpink",
  toneMapped: false,
});
bulletMaterialDefault.color.multiplyScalar(28);

export const Bullet = memo(({
  id,
  player,
  team,
  damage = 10,
  isWater = false,
  speed = DEFAULT_BULLET_SPEED,
  lifetimeMs = DEFAULT_BULLET_LIFETIME_MS,
  bulletScale = 1,
  angle,
  position,
  isLocalHost,
  onHit,
  onExpire,
}) => {
  const rigidbody = useRef();
  const hasHitRef = useRef(false);

  const material = isWater
    ? bulletMaterialWater
    : team === "blue"
      ? bulletMaterialBlue
      : team === "red"
        ? bulletMaterialRed
        : bulletMaterialDefault;

  useEffect(() => {
    playSound("/audios/rifle.mp3", 0.3);

    if (rigidbody.current) {
      rigidbody.current.setLinvel(
        {
          x: Math.sin(angle) * speed,
          y: 0,
          z: Math.cos(angle) * speed,
        },
        true
      );
    }

    const timer = setTimeout(() => {
      if (!hasHitRef.current && isLocalHost) {
        hasHitRef.current = true;
        onExpire?.(id);
      }
    }, lifetimeMs);

    return () => clearTimeout(timer);
  }, []);

  return (
    <group position={[position.x, position.y, position.z]} rotation-y={angle}>
      <group
        position-x={WEAPON_OFFSET.x}
        position-y={WEAPON_OFFSET.y}
        position-z={WEAPON_OFFSET.z}
      >
        <RigidBody
          ref={rigidbody}
          gravityScale={0}
          onIntersectionEnter={(e) => {
            if (hasHitRef.current || !isLocalHost || !rigidbody.current) return;
            const otherData = e.other.rigidBody?.userData;
            if (
              otherData?.type === "bullet" ||
              otherData?.player === player ||
              (team && otherData?.team === team)
            ) {
              return;
            }
            hasHitRef.current = true;
            const rb = rigidbody.current;
            const hitPos = vec3(rb.translation());
            queueMicrotask(() => {
              try {
                rb.setEnabled(false);
              } catch {
                // body may already be unmounted
              }
            });
            onHit(id, hitPos);
          }}
          sensor
          userData={{
            type: "bullet",
            player,
            team,
            damage,
            isWater,
          }}
        >
          <mesh
            position-z={0.25}
            geometry={bulletGeometry}
            material={material}
            scale={bulletScale}
          />
        </RigidBody>
      </group>
    </group>
  );
});
