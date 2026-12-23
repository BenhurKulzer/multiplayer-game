import { memo, useEffect, useRef, useState } from "react";

import { Billboard, CameraControls, Text } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { CapsuleCollider, RigidBody } from "@react-three/rapier";
import { Raycaster, Vector3 } from "three";

import { getTeamColor, getWeaponConfig } from "../gameConfig";
import {
  findBotTarget,
  getBotInput,
  getKeyboardInput,
  isControlKey,
  pickSearchWaypoint,
} from "../input";
import { getProfileInfo, getStat, isBotPlayer, playSound } from "../playerUtils";
import { triggerSmzinhoQuote } from "../smzinho";
import { Soldier } from "./Soldier";

const MOVEMENT_SPEED = 202;
const POS_SYNC_INTERVAL_MS = 66;
const BOT_AI_INTERVAL_MS = 240;
const PICKUP_RADIUS = 2.4;
const BOT_PICKUP_RADIUS = 1.9;
const MAX_DELTA = 0.05;
const EYE_HEIGHT = 1.25;

// Shared scratch objects for zero-allocation line-of-sight checks
const losRaycaster = new Raycaster();
const losOrigin = new Vector3();
const losTarget = new Vector3();
const losDir = new Vector3();

const checkLineOfSight = (fromPos, toPos, obstacles) => {
  if (!obstacles || obstacles.length === 0) return true;
  losOrigin.set(fromPos.x, fromPos.y + EYE_HEIGHT, fromPos.z);
  losTarget.set(toPos.x, toPos.y + EYE_HEIGHT, toPos.z);
  losDir.subVectors(losTarget, losOrigin);
  const dist = losDir.length();
  if (dist < 0.5) return true;
  losDir.divideScalar(dist);

  losRaycaster.set(losOrigin, losDir);
  losRaycaster.near = 0.6;
  losRaycaster.far = dist - 0.5;
  const hits = losRaycaster.intersectObjects(obstacles, false);
  return hits.length === 0;
};

export const WEAPON_OFFSET = {
  x: -0.2,
  y: 1.4,
  z: 0.8,
};

const getBotSeed = (id) =>
  Array.from(id).reduce((sum, ch) => sum + ch.charCodeAt(0), 0);

const CAMERA_LOCKED_MOUSE = {
  left: 0,
  middle: 0,
  right: 0,
  wheel: 0,
};

const CAMERA_LOCKED_TOUCH = {
  one: 0,
  two: 0,
  three: 0,
};

export const SoldierController = memo(({
  state,
  joystick,
  mobileInputRef,
  userPlayer,
  isLocalHost,
  isLocalMode,
  onKilled,
  onFire,
  onSwapWeapon,
  onNearbyPickupChange,
  onStatsChange,
  onQuote,
  entitiesRef,
  obstaclesRef,
  pickupsRef,
  downgradedPerformance,
  ...props
}) => {
  const group = useRef();
  const character = useRef();
  const rigidbody = useRef();
  const lastShoot = useRef(0);
  const lastAngle = useRef(0);
  const lastPosSync = useRef(0);
  const lastBotTick = useRef(0);
  const lastSwapAt = useRef(0);
  const lastNearbyIdRef = useRef(null);
  const swapPressedPrevRef = useRef(false);
  const lastRemoteSyncRef = useRef("");
  const lastRemoteSyncAtRef = useRef(0);
  const searchGoalRef = useRef(null);
  const waypointsRef = useRef([]);
  const lastCheckPosRef = useRef({ x: 0, z: 0, at: 0 });
  const botInputRef = useRef({
    moving: false,
    angle: null,
    moveAngle: 0,
    firing: false,
  });
  const currentAnimationRef = useRef("Idle");
  const hasCameraSnappedRef = useRef(false);
  const respawnTimerRef = useRef(null);
  const pressedKeys = useRef(new Set());
  const tappedKeys = useRef(new Set());
  const controls = useRef();
  const directionalLight = useRef();
  const prevHealthRef = useRef(100);
  const prevDeadRef = useRef(false);
  const botSeed = getBotSeed(state.id);

  const [animation, setAnimation] = useState("Idle");

  const scene = useThree((s) => s.scene);

  const setAnimIfChanged = (nextAnim) => {
    if (currentAnimationRef.current !== nextAnim) {
      currentAnimationRef.current = nextAnim;
      setAnimation(nextAnim);
    }
  };

  const getWaypoints = () => {
    if (waypointsRef.current.length > 0) return waypointsRef.current;
    const found = [];
    for (let i = 0; i < 1000; i++) {
      const spawn = scene.getObjectByName(`spawn_${i}`);
      if (spawn) {
        found.push({ x: spawn.position.x, z: spawn.position.z });
      } else {
        break;
      }
    }
    waypointsRef.current = found;
    return found;
  };

  const spawnRandomly = () => {
    if (!rigidbody.current) return;
    const spawns = [];
    for (let i = 0; i < 1000; i++) {
      const spawn = scene.getObjectByName(`spawn_${i}`);
      if (spawn) {
        spawns.push(spawn);
      } else {
        break;
      }
    }
    const spawnPos =
      spawns[Math.floor(Math.random() * spawns.length)]?.position;
    const target = spawnPos
      ? { x: spawnPos.x, y: spawnPos.y + 1, z: spawnPos.z }
      : { x: 0, y: 1, z: 0 };
    rigidbody.current.setTranslation(target, true);
    rigidbody.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    rigidbody.current.wakeUp?.();
    searchGoalRef.current = null;
  };

  useFrame((_, rawDelta) => {
    if (!rigidbody.current || !character.current) return;

    const delta = Math.min(rawDelta, MAX_DELTA);
    const now = Date.now();
    const isDead = !!getStat(state, "dead", false);
    const myTeam = getStat(state, "team", "blue");
    const myWeaponId = getStat(state, "weapon", "AK");
    const weaponCfg = getWeaponConfig(myWeaponId);

    const rawPos = rigidbody.current.translation();
    const currentPos = { x: rawPos.x, y: rawPos.y, z: rawPos.z };

    if (isLocalHost && currentPos.y < -5) {
      spawnRandomly();
      return;
    }

    if (entitiesRef) {
      entitiesRef.current[state.id] = {
        id: state.id,
        team: myTeam,
        pos: currentPos,
        dead: isDead,
      };
    }

    if (controls.current) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isPortraitMobile = vh > vw && vw < 768;
      const isLandscapeMobile = vw >= vh && vh < 520;
      const cameraDistanceY = isPortraitMobile
        ? 18
        : isLandscapeMobile
          ? 15
          : vw < 1024
            ? 17
            : 20;
      const cameraDistanceZ = isPortraitMobile
        ? 13
        : isLandscapeMobile
          ? 11.5
          : vw < 1024
            ? 13
            : 16;
      const enableTransition = hasCameraSnappedRef.current;
      hasCameraSnappedRef.current = true;

      controls.current.setLookAt(
        currentPos.x,
        currentPos.y + (isDead ? 12 : cameraDistanceY),
        currentPos.z + (isDead ? 2 : cameraDistanceZ),
        currentPos.x,
        currentPos.y + 1.5,
        currentPos.z,
        enableTransition
      );
    }

    if (isDead) {
      setAnimIfChanged("Death");
      return;
    }

    let moving = false;
    let firing = false;
    let aimAngle = lastAngle.current;
    let moveAngle = lastAngle.current;

    if (!userPlayer && isBotPlayer(state)) {
      if (isLocalHost && entitiesRef) {
        if (now - lastBotTick.current >= BOT_AI_INTERVAL_MS) {
          lastBotTick.current = now;
          const candidate = findBotTarget(
            state.id,
            currentPos,
            entitiesRef.current,
            lastAngle.current,
            myTeam
          );
          const hasLOS = candidate
            ? checkLineOfSight(
                currentPos,
                candidate.pos,
                obstaclesRef?.current
              )
            : false;

          if (!candidate) {
            const goal = searchGoalRef.current;
            const distToGoal = goal
              ? Math.hypot(goal.x - currentPos.x, goal.z - currentPos.z)
              : 0;
            const elapsedStuck = now - lastCheckPosRef.current.at;
            const movedDist = Math.hypot(
              currentPos.x - lastCheckPosRef.current.x,
              currentPos.z - lastCheckPosRef.current.z
            );
            const isStuck = elapsedStuck > 1400 && movedDist < 0.45;

            if (!goal || distToGoal < 2.5 || isStuck) {
              searchGoalRef.current = pickSearchWaypoint(
                currentPos,
                getWaypoints()
              );
              lastCheckPosRef.current = {
                x: currentPos.x,
                z: currentPos.z,
                at: now,
              };
            } else if (elapsedStuck > 1400) {
              lastCheckPosRef.current = {
                x: currentPos.x,
                z: currentPos.z,
                at: now,
              };
            }
          } else {
            lastCheckPosRef.current = {
              x: currentPos.x,
              z: currentPos.z,
              at: now,
            };
          }

          botInputRef.current = getBotInput(
            state.id,
            currentPos,
            entitiesRef.current,
            now,
            botSeed,
            lastAngle.current,
            hasLOS,
            searchGoalRef.current,
            myTeam,
            weaponCfg.range
          );

          // Bots pick up better weapons when passing close by
          if (pickupsRef?.current && now - lastSwapAt.current > 1500) {
            for (const pk of pickupsRef.current) {
              const d = Math.hypot(
                pk.position.x - currentPos.x,
                pk.position.z - currentPos.z
              );
              if (
                d <= BOT_PICKUP_RADIUS &&
                getWeaponConfig(pk.weapon).score > weaponCfg.score
              ) {
                lastSwapAt.current = now;
                onSwapWeapon?.(state.id, pk.id);
                break;
              }
            }
          }
        }
        const botInput = botInputRef.current;
        moving = botInput.moving;
        firing = botInput.firing;
        if (typeof botInput.angle === "number") {
          aimAngle = botInput.angle;
          moveAngle = botInput.moveAngle;
        }
      }
    } else {
      const activeKeys =
        tappedKeys.current.size > 0
          ? new Set([...pressedKeys.current, ...tappedKeys.current])
          : pressedKeys.current;

      const kb = userPlayer
        ? getKeyboardInput(activeKeys)
        : { moving: false, angle: null, firing: false };

      const touch = userPlayer
        ? mobileInputRef?.current
        : getStat(state, "mobileInput", null);
      const touchMoving = !!touch?.moving && typeof touch.angle === "number";
      const touchFiring = !!touch?.firing;
      const touchSwap = !!touch?.swapRequested;

      const joyPressed = !!joystick?.isJoystickPressed();
      const joyAngle = joyPressed ? joystick.angle() : null;

      if (kb.moving) {
        moving = true;
        aimAngle = kb.angle;
        moveAngle = kb.angle;
      } else if (touchMoving) {
        moving = true;
        aimAngle = touch.angle;
        moveAngle = touch.angle;
      } else if (joyPressed && typeof joyAngle === "number") {
        moving = true;
        aimAngle = joyAngle;
        moveAngle = joyAngle;
      }

      firing = kb.firing || touchFiring || !!joystick?.isPressed("fire");

      // Compute swap press edge once per frame (used by both guest sync and host pickup logic)
      const swapPressed = userPlayer && activeKeys.has("KeyE");
      const swapEdge =
        (swapPressed && !swapPressedPrevRef.current) || touchSwap;
      if (userPlayer) {
        swapPressedPrevRef.current = swapPressed;
        if (tappedKeys.current.size > 0) {
          tappedKeys.current.clear();
        }
      }

      // Sync local player input (keyboard + touch) for WebRTC guests so host simulates it
      if (userPlayer && !isLocalMode && !isLocalHost) {
        const quantizedAngle =
          typeof aimAngle === "number" ? Math.round(aimAngle * 50) / 50 : 0;
        if (touchSwap && mobileInputRef?.current) {
          mobileInputRef.current.swapRequested = false;
        }
        const syncKey = `${moving ? 1 : 0}:${quantizedAngle}:${firing ? 1 : 0}:${swapEdge ? 1 : 0}`;
        const activeInput = moving || firing || swapEdge;
        if (
          syncKey !== lastRemoteSyncRef.current ||
          (activeInput && now - lastRemoteSyncAtRef.current >= 120)
        ) {
          lastRemoteSyncRef.current = syncKey;
          lastRemoteSyncAtRef.current = now;
          state.setState("mobileInput", {
            moving,
            angle: quantizedAngle,
            firing,
            swapRequested: swapEdge,
          });
        }
      }

      // Nearby weapon pickup detection + E key / mobile button swap for user player
      if (userPlayer && pickupsRef?.current) {
        let closest = null;
        let closestDist = PICKUP_RADIUS;
        for (const pk of pickupsRef.current) {
          const d = Math.hypot(
            pk.position.x - currentPos.x,
            pk.position.z - currentPos.z
          );
          if (d < closestDist) {
            closestDist = d;
            closest = pk;
          }
        }
        const nextId = closest ? `${closest.id}:${closest.weapon}` : null;
        if (nextId !== lastNearbyIdRef.current) {
          lastNearbyIdRef.current = nextId;
          onNearbyPickupChange?.(closest);
        }
        if (touchSwap && mobileInputRef?.current) {
          mobileInputRef.current.swapRequested = false;
        }
        if (isLocalHost && swapEdge && closest && now - lastSwapAt.current > 350) {
          lastSwapAt.current = now;
          onSwapWeapon?.(state.id, closest.id);
        }
      } else if (
        !userPlayer &&
        isLocalHost &&
        touchSwap &&
        pickupsRef?.current &&
        now - lastSwapAt.current > 350
      ) {
        let closest = null;
        let closestDist = PICKUP_RADIUS;
        for (const pk of pickupsRef.current) {
          const d = Math.hypot(
            pk.position.x - currentPos.x,
            pk.position.z - currentPos.z
          );
          if (d < closestDist) {
            closestDist = d;
            closest = pk;
          }
        }
        if (closest) {
          lastSwapAt.current = now;
          onSwapWeapon?.(state.id, closest.id);
        }
        state.setState("mobileInput", {
          moving: touchMoving,
          angle: touch?.angle ?? 0,
          firing: touchFiring,
          swapRequested: false,
        });
      }
    }

    if (typeof aimAngle === "number") {
      lastAngle.current = aimAngle;
      character.current.rotation.y = aimAngle;
    }

    if (moving && isLocalHost) {
      const impulse = {
        x: Math.sin(moveAngle) * MOVEMENT_SPEED * delta,
        y: 0,
        z: Math.cos(moveAngle) * MOVEMENT_SPEED * delta,
      };
      rigidbody.current.applyImpulse(impulse, true);
    }

    if (firing) {
      setAnimIfChanged(moving ? "Run_Shoot" : "Idle_Shoot");

      if (isLocalHost && now - lastShoot.current > weaponCfg.fireRate) {
        lastShoot.current = now;
        const pellets = weaponCfg.pellets || 1;
        for (let i = 0; i < pellets; i++) {
          const jitter =
            weaponCfg.spread > 0
              ? (Math.random() - 0.5) * 2 * weaponCfg.spread
              : 0;
          onFire({
            id: `${state.id}-${now}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            position: currentPos,
            angle: aimAngle + jitter,
            player: state.id,
            team: myTeam,
            damage: weaponCfg.damage,
            isWater: !!weaponCfg.isWaterGun,
            speed: weaponCfg.speed,
            lifetimeMs: weaponCfg.lifetimeMs,
            bulletScale: weaponCfg.bulletScale,
          });
        }
      }
    } else {
      setAnimIfChanged(moving ? "Run" : "Idle");
    }

    if (isLocalHost) {
      if (!isLocalMode && now - lastPosSync.current >= POS_SYNC_INTERVAL_MS) {
        lastPosSync.current = now;
        state.setState("pos", currentPos);
        state.setState("rotY", lastAngle.current);
        state.setState("anim", currentAnimationRef.current);
      } else if (isLocalMode) {
        state.setState("pos", currentPos);
      }
    } else {
      const pos = getStat(state, "pos", null);
      if (pos) {
        const dx = pos.x - currentPos.x;
        const dy = pos.y - currentPos.y;
        const dz = pos.z - currentPos.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        // Snap immediately on spawn/respawn/large jumps, otherwise interpolate smoothly
        if (distSq > 16) {
          rigidbody.current.setTranslation(pos, true);
        } else if (distSq > 0.0004) {
          const alpha = 1 - Math.exp(-18 * delta);
          rigidbody.current.setTranslation(
            {
              x: currentPos.x + dx * alpha,
              y: currentPos.y + dy * alpha,
              z: currentPos.z + dz * alpha,
            },
            true
          );
        }
      }
      const remoteRotY = getStat(state, "rotY", null);
      if (typeof remoteRotY === "number") {
        let diff = remoteRotY - lastAngle.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const rotAlpha = 1 - Math.exp(-20 * delta);
        const nextAngle = Math.abs(diff) > 0.005 ? lastAngle.current + diff * rotAlpha : remoteRotY;
        lastAngle.current = nextAngle;
        character.current.rotation.y = nextAngle;
      }
      const remoteAnim = getStat(state, "anim", null);
      if (remoteAnim) {
        setAnimIfChanged(remoteAnim);
      }
    }
  });

  useEffect(() => {
    if (!userPlayer) {
      pressedKeys.current.clear();
      tappedKeys.current.clear();
      return;
    }

    const isEditable = (target) =>
      target instanceof HTMLElement &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable);

    const resolveKeyCode = (e) => {
      if (e.code && isControlKey(e.code)) return e.code;
      const key = String(e.key || "").toLowerCase();
      if (key === "w") return "KeyW";
      if (key === "a") return "KeyA";
      if (key === "s") return "KeyS";
      if (key === "d") return "KeyD";
      if (key === "e") return "KeyE";
      if (key === " " || key === "spacebar") return "Space";
      if (key === "arrowup") return "ArrowUp";
      if (key === "arrowdown") return "ArrowDown";
      if (key === "arrowleft") return "ArrowLeft";
      if (key === "arrowright") return "ArrowRight";
      return null;
    };

    const onKeyDown = (e) => {
      if (isEditable(e.target)) return;
      const code = resolveKeyCode(e);
      if (code) {
        e.preventDefault();
        pressedKeys.current.add(code);
        tappedKeys.current.add(code);
      }
    };

    const onKeyUp = (e) => {
      const code = resolveKeyCode(e);
      if (code) {
        pressedKeys.current.delete(code);
      }
      if (e.code) {
        pressedKeys.current.delete(e.code);
      }
    };

    const onBlur = () => {
      pressedKeys.current.clear();
      tappedKeys.current.clear();
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
    };
  }, [userPlayer]);

  useEffect(() => {
    if (isLocalHost) {
      spawnRandomly();
    }
    return () => {
      if (respawnTimerRef.current) {
        clearTimeout(respawnTimerRef.current);
        respawnTimerRef.current = null;
      }
    };
  }, []);

  const currentHealth = getStat(state, "health", 100);
  const currentDead = !!getStat(state, "dead", false);
  const currentTeam = getStat(state, "team", "blue");
  const currentWeapon = getStat(state, "weapon", "AK");
  const profile = getProfileInfo(state);
  const displayColor = getTeamColor(currentTeam, profile.color);

  useEffect(() => {
    if (currentDead && !prevDeadRef.current) {
      playSound("/audios/dead.mp3", 0.5);
      triggerSmzinhoQuote("dead", onQuote);
    }
    prevDeadRef.current = currentDead;
  }, [currentDead]);

  useEffect(() => {
    if (currentHealth < prevHealthRef.current && currentHealth < 100 && currentHealth > 0) {
      playSound("/audios/hurt.mp3", 0.4);
      triggerSmzinhoQuote("hit", onQuote);
    }
    prevHealthRef.current = currentHealth;
  }, [currentHealth]);

  useEffect(() => {
    if (character.current && directionalLight.current && userPlayer) {
      directionalLight.current.target = character.current;
    }
  }, [userPlayer]);

  return (
    <group {...props} ref={group}>
      {userPlayer && (
        <CameraControls
          ref={controls}
          mouseButtons={CAMERA_LOCKED_MOUSE}
          touches={CAMERA_LOCKED_TOUCH}
        />
      )}
      <RigidBody
        ref={rigidbody}
        colliders={false}
        linearDamping={12}
        lockRotations
        type={isLocalHost ? "dynamic" : "kinematicPosition"}
        userData={{ type: "player", player: state.id, team: currentTeam }}
        onIntersectionEnter={({ other }) => {
          const health = getStat(state, "health", 100);
          const bulletData = other.rigidBody?.userData;
          if (
            isLocalHost &&
            bulletData?.type === "bullet" &&
            bulletData.player !== state.id &&
            (!currentTeam || bulletData.team !== currentTeam) &&
            health > 0
          ) {
            if (bulletData.isWater || bulletData.damage === 0) {
              playSound("/audios/watergun/chaves-nem-doeu.mp3", 0.7);
              onQuote?.({
                id: Date.now() + Math.random(),
                event: "hit",
                text: "Nem doeu!",
              });
              return;
            }
            const damage = bulletData.damage || 10;
            const newHealth = Math.max(0, health - damage);

            if (newHealth <= 0) {
              const deaths = getStat(state, "deaths", 0);
              state.setState("deaths", deaths + 1);
              state.setState("dead", true);
              state.setState("health", 0);
              onStatsChange?.();

              const rb = rigidbody.current;
              queueMicrotask(() => {
                try {
                  rb?.setEnabled(false);
                } catch {
                  // body may already be unmounted
                }
              });

              if (respawnTimerRef.current) {
                clearTimeout(respawnTimerRef.current);
              }
              respawnTimerRef.current = setTimeout(() => {
                respawnTimerRef.current = null;
                if (!rigidbody.current) return;
                spawnRandomly();
                rigidbody.current.setEnabled(true);
                state.setState("health", 100);
                state.setState("dead", false);
                onStatsChange?.();
              }, 2000);

              onKilled(state.id, other.rigidBody.userData.player);
            } else {
              state.setState("health", newHealth);
              onStatsChange?.();
            }
          }
        }}
      >
        <PlayerInfo name={profile.name} color={displayColor} health={currentHealth} />

        <group ref={character}>
          <Soldier color={displayColor} animation={animation} weapon={currentWeapon} />

          {userPlayer && (
            <Crosshair
              position={[WEAPON_OFFSET.x, WEAPON_OFFSET.y, WEAPON_OFFSET.z]}
            />
          )}
        </group>

        {userPlayer && (
          <directionalLight
            ref={directionalLight}
            position={[25, 18, -25]}
            intensity={0.35}
            castShadow={!downgradedPerformance}
            shadow-camera-near={0}
            shadow-camera-far={100}
            shadow-camera-left={-20}
            shadow-camera-right={20}
            shadow-camera-top={20}
            shadow-camera-bottom={-20}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-bias={-0.0001}
          />
        )}
        <CapsuleCollider args={[0.7, 0.6]} position={[0, 1.28, 0]} />
      </RigidBody>
    </group>
  );
});

const PlayerInfo = memo(({ name, color, health }) => {
  const clampedHealth = Math.max(0, Math.min(100, health));
  return (
    <Billboard position-y={2.5}>
      <Text position-y={0.36} fontSize={0.4}>
        {name}
        <meshBasicMaterial color={color} />
      </Text>

      <mesh position-z={-0.1}>
        <planeGeometry args={[1, 0.2]} />
        <meshBasicMaterial color="black" transparent opacity={0.5} />
      </mesh>

      <mesh
        scale-x={clampedHealth / 100}
        position-x={-0.5 * (1 - clampedHealth / 100)}
      >
        <planeGeometry args={[1, 0.2]} />
        <meshBasicMaterial color="red" />
      </mesh>
    </Billboard>
  );
});

const Crosshair = memo((props) => {
  return (
    <group {...props}>
      <mesh position-z={1}>
        <boxGeometry args={[0.05, 0.05, 0.05]} />
        <meshBasicMaterial color="black" transparent opacity={0.9} />
      </mesh>

      <mesh position-z={2}>
        <boxGeometry args={[0.05, 0.05, 0.05]} />
        <meshBasicMaterial color="black" transparent opacity={0.85} />
      </mesh>

      <mesh position-z={3}>
        <boxGeometry args={[0.05, 0.05, 0.05]} />
        <meshBasicMaterial color="black" transparent opacity={0.8} />
      </mesh>

      <mesh position-z={4.5}>
        <boxGeometry args={[0.05, 0.05, 0.05]} />
        <meshBasicMaterial color="black" opacity={0.7} transparent />
      </mesh>

      <mesh position-z={6.5}>
        <boxGeometry args={[0.05, 0.05, 0.05]} />
        <meshBasicMaterial color="black" opacity={0.6} transparent />
      </mesh>

      <mesh position-z={9}>
        <boxGeometry args={[0.05, 0.05, 0.05]} />
        <meshBasicMaterial color="black" opacity={0.2} transparent />
      </mesh>
    </group>
  );
});
