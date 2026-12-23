const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export const BOT_DETECT_RANGE = 22;
export const BOT_SHOOT_RANGE = 16;
export const BOT_CLOSE_RANGE = 5.5;
export const BOT_VISION_HALF_ANGLE = Math.PI / 3; // 120 deg forward vision cone

const normalizeAngleDiff = (a, b) => {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
};

export const isControlKey = (code) =>
  code in MOVE_KEYS || code === "Space" || code === "KeyE";

export const getKeyboardInput = (pressedKeys) => {
  let dx = 0;
  let dz = 0;

  for (const code of pressedKeys) {
    const dir = MOVE_KEYS[code];
    if (dir) {
      dx += dir[0];
      dz += dir[1];
    }
  }

  const moving = dx !== 0 || dz !== 0;
  const firing = pressedKeys.has("Space");

  return {
    moving,
    angle: moving ? Math.atan2(dx, dz) : null,
    firing,
  };
};

// Finds the closest living ENEMY inside the bot's vision area (range + FOV cone, or close awareness).
export const findBotTarget = (
  botId,
  botPos,
  entities,
  currentAngle = 0,
  botTeam = null
) => {
  const list = Array.isArray(entities) ? entities : Object.values(entities || {});
  let best = null;
  let minDist = Infinity;

  for (let i = 0; i < list.length; i++) {
    const entity = list[i];
    if (!entity || entity.id === botId || entity.dead || !entity.pos) continue;
    if (botTeam && entity.team && entity.team === botTeam) continue;

    const dx = entity.pos.x - botPos.x;
    const dz = entity.pos.z - botPos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > BOT_DETECT_RANGE) continue;

    const angleToTarget = Math.atan2(dx, dz);
    const angleDiff = normalizeAngleDiff(angleToTarget, currentAngle);
    const inVisionCone = angleDiff <= BOT_VISION_HALF_ANGLE;
    const inCloseRange = dist <= BOT_CLOSE_RANGE;

    if (!inVisionCone && !inCloseRange) continue;

    if (dist < minDist) {
      minDist = dist;
      best = {
        id: entity.id,
        pos: entity.pos,
        dx,
        dz,
        dist,
        angleToTarget,
        inVisionCone,
      };
    }
  }

  return best;
};

// Picks a roam/search waypoint away from the bot's current position.
export const pickSearchWaypoint = (botPos, waypoints = []) => {
  if (waypoints.length > 0) {
    const far = waypoints.filter(
      (wp) => Math.hypot(wp.x - botPos.x, wp.z - botPos.z) >= 6
    );
    const pool = far.length > 0 ? far : waypoints;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  return {
    x: (Math.random() * 2 - 1) * 16,
    z: (Math.random() * 2 - 1) * 16,
  };
};

// Chase/strafe AI with vision cone, LOS gating, and active waypoint searching when idle.
export const getBotInput = (
  botId,
  botPos,
  entities,
  now,
  seed = 0,
  currentAngle = 0,
  hasLineOfSight = true,
  searchGoal = null,
  botTeam = null,
  shootRange = BOT_SHOOT_RANGE
) => {
  const target = findBotTarget(botId, botPos, entities, currentAngle, botTeam);

  if (!target) {
    if (searchGoal) {
      const dx = searchGoal.x - botPos.x;
      const dz = searchGoal.z - botPos.z;
      const goalAngle = Math.atan2(dx, dz);
      return {
        moving: true,
        angle: goalAngle,
        moveAngle: goalAngle,
        firing: false,
        target: null,
      };
    }
    const patrolAngle =
      Math.sin(now / 2600 + seed * 1.7) * Math.PI + seed * 0.6;
    return {
      moving: true,
      angle: patrolAngle,
      moveAngle: patrolAngle,
      firing: false,
      target: null,
    };
  }

  const { angleToTarget, dist, inVisionCone } = target;
  const strafeSign = Math.sin(now / 1200 + seed) >= 0 ? 1 : -1;

  let moveAngle = angleToTarget;
  if (hasLineOfSight) {
    if (dist < 6) {
      moveAngle = angleToTarget + Math.PI + strafeSign * 0.4;
    } else if (dist <= 13) {
      moveAngle = angleToTarget + strafeSign * (Math.PI / 2.2);
    }
  } else {
    // Flank around obstacle while keeping target direction
    moveAngle = angleToTarget + strafeSign * 0.85;
  }

  return {
    moving: true,
    angle: angleToTarget,
    moveAngle,
    firing: dist <= shootRange && inVisionCone && hasLineOfSight,
    target,
  };
};
