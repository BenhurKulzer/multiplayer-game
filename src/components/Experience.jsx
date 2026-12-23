import { useCallback, useEffect, useRef, useState } from "react";

import { Environment } from "@react-three/drei";
import { useThree } from "@react-three/fiber";

import {
  getRoomCode,
  insertCoin,
  isHost,
  myPlayer,
  onPlayerJoin,
  useIsHost,
  useMultiplayerState,
} from "playroomkit";

import {
  MAX_ROOM_PLAYERS,
  getTeamColor,
  getWeaponConfig,
  pickBalancedTeam,
  pickRandomWeapon,
} from "../gameConfig";
import { getProfileInfo, getStat, isBotPlayer, playSound } from "../playerUtils";
import { triggerSmzinhoQuote } from "../smzinho";
import { Bullet } from "./Bullet";
import { BulletHit } from "./BulletHit";
import { Map } from "./Map";
import { SoldierController } from "./SoldierController";
import { WeaponPickup } from "./WeaponPickup";

const PICKUP_COUNT = 6;
const DEFAULT_PICKUP_POSITIONS = [
  { x: 10, z: 4 },
  { x: -10, z: -4 },
  { x: 0, z: 10 },
  { x: -2, z: -10 },
  { x: 12, z: -8 },
  { x: -12, z: 10 },
];

const BOT_COLORS = ["#e74c3c", "#3498db", "#2ecc71", "#f39c12", "#9b59b6"];
const CONNECT_TIMEOUT_MS = 4000;
const PLAYER_JOIN_TIMEOUT_MS = 3000;
const MAX_ACTIVE_BULLETS = 28;
const MAX_ACTIVE_HITS = 12;
const NETWORK_SYNC_INTERVAL_MS = 50;

export const isRoomExpiredError = (value) => {
  const msg = String(value?.message || value?.reason || value || "").toLowerCase();
  return (
    msg.includes("quota") ||
    msg.includes("no-game-id") ||
    msg.includes("no game id") ||
    msg.includes("room expired") ||
    msg.includes("expired")
  );
};

const createMemoryState = (id, data, { isBot = false, isLocal = false } = {}) => ({
  id,
  isBot,
  isLocal,
  state: data,
  getProfile: () => ({ ...data.profile }),
  getState: (key) => data[key],
  setState: (key, value) => {
    data[key] = value;
  },
  onQuit: () => () => {},
});

const ResponsiveCamera = () => {
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    const updateCamera = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isPortraitMobile = vh > vw && vw < 768;
      const isLandscapeMobile = vw >= vh && vh < 520;
      const nextFov = isPortraitMobile ? 62 : isLandscapeMobile ? 42 : 35;
      if (camera.fov !== nextFov) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    };

    updateCamera();
    window.addEventListener("resize", updateCamera);
    window.addEventListener("orientationchange", updateCamera);
    return () => {
      window.removeEventListener("resize", updateCamera);
      window.removeEventListener("orientationchange", updateCamera);
    };
  }, [camera]);

  return null;
};

export const Experience = ({
  downgradedPerformance = false,
  started = false,
  playerProfile,
  initialBotCount = 2,
  requestedRoomCode = "",
  mobileInputRef,
  onReady,
  onRoomCodeChange,
  onRoomFull,
  onRoomExpired,
  onPlayersChange,
  onCanManageBotsChange,
  onQuote,
  onNearbyPickupChange,
  botActionsRef,
}) => {
  const [players, setPlayers] = useState([]);
  const [bullets, setBullets] = useState([]);
  const [hits, setHits] = useState([]);
  const [pickups, setPickups] = useState(() =>
    DEFAULT_PICKUP_POSITIONS.slice(0, PICKUP_COUNT).map((pos, idx) => ({
      id: `pickup-${idx + 1}`,
      weapon: idx === 0 ? "WaterGun" : pickRandomWeapon(),
      position: pos,
    }))
  );
  const [statsVersion, setStatsVersion] = useState(0);
  const [localMode, setLocalMode] = useState(false);

  const playersRef = useRef([]);
  const pickupsRef = useRef([]);
  const entitiesRef = useRef({});
  const obstaclesRef = useRef([]);
  const botsInitializedRef = useRef(false);
  const botCounterRef = useRef(0);
  const startedRef = useRef(false);
  const localModeRef = useRef(false);
  const hitBulletIdsRef = useRef(new Set());
  const bulletSyncTimerRef = useRef(null);
  const hitSyncTimerRef = useRef(null);
  const latestBulletsRef = useRef([]);
  const latestHitsRef = useRef([]);
  const cleanupJoinRef = useRef(null);
  const joinFallbackTimerRef = useRef(null);
  const readyCalledRef = useRef(false);

  const playroomHost = useIsHost();
  const effectiveIsHost = localMode || playroomHost;
  const playerProfileRef = useRef(playerProfile);
  playerProfileRef.current = playerProfile;
  playersRef.current = players;
  pickupsRef.current = pickups;
  localModeRef.current = localMode;

  const markReady = useCallback(() => {
    if (readyCalledRef.current) return;
    readyCalledRef.current = true;
    onReady?.();
  }, [onReady]);

  const bumpStats = useCallback(() => {
    setStatsVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    onCanManageBotsChange?.(started && effectiveIsHost);
  }, [started, effectiveIsHost, onCanManageBotsChange]);

  useEffect(() => {
    if (!onPlayersChange) return;
    const currentMyId = localMode ? "local-player" : myPlayer()?.id;
    onPlayersChange(
      players.map(({ state }) => {
        const profile = getProfileInfo(state);
        const bot = isBotPlayer(state);
        const isMe = !bot && (state.isLocal || state.id === currentMyId);
        const team = getStat(state, "team", "blue");
        const weapon = getStat(state, "weapon", "AK");
        return {
          id: state.id,
          isBot: bot,
          isMe,
          team,
          weapon,
          name: profile.name,
          color: getTeamColor(team, profile.color),
          photo: profile.photo,
          icon: profile.icon,
          kills: getStat(state, "kills", 0),
          deaths: getStat(state, "deaths", 0),
        };
      })
    );
  }, [players, statsVersion, localMode, onPlayersChange]);

  const makeBotEntry = useCallback(
    (extraTeams = []) => {
      botCounterRef.current += 1;
      const index = botCounterRef.current;
      const existingTeams = [
        ...playersRef.current.map((p) => getStat(p.state, "team", "blue")),
        ...extraTeams,
      ];
      const team = pickBalancedTeam(existingTeams);
      const weapon = pickRandomWeapon();
      const data = {
        health: 100,
        deaths: 0,
        kills: 0,
        dead: false,
        pos: null,
        team,
        weapon,
        profile: {
          name: `Bot ${index}`,
          color: getTeamColor(team, BOT_COLORS[(index - 1) % BOT_COLORS.length]),
          photo: "",
        },
      };
      const botState = createMemoryState(`bot-${index}`, data, { isBot: true });
      const origSetState = botState.setState;
      botState.setState = (key, value) => {
        origSetState(key, value);
        if (key !== "pos") bumpStats();
      };
      return { state: botState, joystick: null };
    },
    [bumpStats]
  );

  // shortcut: bots live on host only; sync snapshots via useMultiplayerState for multiplayer guests
  const addBot = useCallback(() => {
    if (!localModeRef.current && !isHost()) return;
    if (playersRef.current.length >= MAX_ROOM_PLAYERS) return;
    const newBot = makeBotEntry();
    setPlayers((prev) => {
      if (prev.length >= MAX_ROOM_PLAYERS) return prev;
      if (prev.some((p) => p.state.id === newBot.state.id)) return prev;
      return [...prev, newBot];
    });
  }, [makeBotEntry]);

  const removeBot = useCallback(() => {
    if (!localModeRef.current && !isHost()) return;
    setPlayers((prev) => {
      const lastBotIndex = [...prev]
        .reverse()
        .findIndex((p) => isBotPlayer(p.state));
      if (lastBotIndex === -1) return prev;
      const targetIndex = prev.length - 1 - lastBotIndex;
      const removed = prev[targetIndex];
      delete entitiesRef.current[removed.state.id];
      return prev.filter((p) => p.state.id !== removed.state.id);
    });
  }, []);

  if (botActionsRef) {
    botActionsRef.current = { addBot, removeBot };
  }

  useEffect(() => {
    if (
      started &&
      effectiveIsHost &&
      players.length > 0 &&
      !botsInitializedRef.current
    ) {
      botsInitializedRef.current = true;
      const humanCount = playersRef.current.filter(
        (p) => !isBotPlayer(p.state)
      ).length;
      const count = Math.max(
        0,
        Math.min(
          Math.floor(initialBotCount),
          Math.max(0, MAX_ROOM_PLAYERS - humanCount)
        )
      );
      if (count > 0) {
        const assignedTeams = [];
        const initialBots = Array.from({ length: count }, () => {
          const entry = makeBotEntry(assignedTeams);
          assignedTeams.push(getStat(entry.state, "team", "blue"));
          return entry;
        });
        setPlayers((prev) => [...prev, ...initialBots]);
      }
    }
  }, [started, effectiveIsHost, players.length, initialBotCount, makeBotEntry]);

  const startLocalFallback = useCallback(() => {
    if (typeof cleanupJoinRef.current === "function") {
      cleanupJoinRef.current();
      cleanupJoinRef.current = null;
    }
    if (joinFallbackTimerRef.current) {
      clearTimeout(joinFallbackTimerRef.current);
      joinFallbackTimerRef.current = null;
    }
    setLocalMode(true);
    localModeRef.current = true;
    const chosen = playerProfileRef.current || {};
    const resolvedProfile = {
      name: chosen.name?.trim() || "Jogador",
      color: chosen.color || "#06b6d4",
      icon: chosen.icon || "🪖",
      photo: "",
    };
    const existingTeams = playersRef.current.map((p) =>
      getStat(p.state, "team", "blue")
    );
    const team = pickBalancedTeam(existingTeams);
    const weapon = pickRandomWeapon();
    const data = {
      health: 100,
      deaths: 0,
      kills: 0,
      dead: false,
      pos: null,
      team,
      weapon,
      profile: resolvedProfile,
      customProfile: resolvedProfile,
    };
    const localPlayer = createMemoryState("local-player", data, {
      isLocal: true,
    });
    const origSetState = localPlayer.setState;
    localPlayer.setState = (key, value) => {
      origSetState(key, value);
      if (key !== "pos") bumpStats();
    };
    setPlayers((prev) => {
      if (prev.some((p) => !isBotPlayer(p.state))) return prev;
      return [{ state: localPlayer, joystick: null }, ...prev];
    });
    markReady();
  }, [bumpStats, markReady]);

  const startMatch = useCallback(async () => {
    try {
      const coinOptions = {
        skipLobby: true,
        maxPlayersPerRoom: MAX_ROOM_PLAYERS,
      };
      const gameId = import.meta.env.VITE_PLAYROOM_GAME_ID?.trim();
      if (gameId) {
        coinOptions.gameId = gameId;
      }
      const cleanCode = requestedRoomCode?.trim().toUpperCase();
      if (cleanCode) {
        coinOptions.roomCode = cleanCode;
      }

      await Promise.race([
        insertCoin(coinOptions),
        new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error("Playroom connection timeout")),
            CONNECT_TIMEOUT_MS
          )
        ),
      ]);
    } catch (err) {
      const msg = String(err?.message || err || "");
      if (isRoomExpiredError(msg)) {
        startedRef.current = false;
        onRoomExpired?.();
        return;
      }
      if (msg.toLowerCase().includes("limit") || msg.toLowerCase().includes("full")) {
        startedRef.current = false;
        onRoomFull?.("Sala cheia! Todos os slots estão ocupados por jogadores.");
        return;
      }
      console.warn(
        "PlayroomKit indisponível, iniciando em modo local:",
        msg
      );
      startLocalFallback();
      return;
    }

    if (localModeRef.current) return;

    const code = getRoomCode();
    if (code) {
      onRoomCodeChange?.(code);
    }

    const unsubscribe = onPlayerJoin((state) => {
      if (localModeRef.current) return;

      if (joinFallbackTimerRef.current) {
        clearTimeout(joinFallbackTimerRef.current);
        joinFallbackTimerRef.current = null;
      }

      const alreadyJoined = playersRef.current.some(
        (p) => p.state.id === state.id
      );
      if (!alreadyJoined && playersRef.current.length >= MAX_ROOM_PLAYERS) {
        const botIndex = [...playersRef.current]
          .reverse()
          .findIndex((p) => isBotPlayer(p.state));
        if (botIndex !== -1) {
          // Replace one bot so the new human player can join
          const targetIdx = playersRef.current.length - 1 - botIndex;
          const removedBot = playersRef.current[targetIdx];
          delete entitiesRef.current[removedBot.state.id];
          setPlayers((prev) =>
            prev.filter((p) => p.state.id !== removedBot.state.id)
          );
          onQuote?.({
            id: Date.now() + Math.random(),
            event: "kill",
            text: `Bot substituído por novo jogador!`,
          });
        } else {
          // All slots are real humans: inform room full
          const msg = "Sala cheia! Todos os slots estão ocupados por jogadores.";
          if (state.id === myPlayer()?.id) {
            onRoomFull?.(msg);
          } else {
            onQuote?.({
              id: Date.now() + Math.random(),
              event: "dead",
              text: msg,
            });
            state.kick?.();
          }
          return;
        }
      }

      state.setState("health", 100);
      state.setState("deaths", 0);
      state.setState("kills", 0);
      state.setState("dead", false);
      if (!getStat(state, "team", null)) {
        const existingTeams = playersRef.current.map((p) =>
          getStat(p.state, "team", "blue")
        );
        state.setState("team", pickBalancedTeam(existingTeams));
      }
      if (!getStat(state, "weapon", null)) {
        state.setState("weapon", pickRandomWeapon());
      }
      state.setState("ctr-joystick", false);
      state.setState("ctr-angle", 0);
      state.setState("ctr-fire", false);
      state.setState("mobileInput", null);

      const joystick = null;

      if (state.id === myPlayer()?.id) {
        const chosen = playerProfileRef.current || {};
        state.setState("customProfile", {
          name: chosen.name?.trim() || "Jogador",
          color: chosen.color || "#06b6d4",
          icon: chosen.icon || "🪖",
          photo: "",
        });
      }

      setPlayers((prev) => {
        if (prev.some((p) => p.state.id === state.id)) return prev;
        return [...prev, { state, joystick }];
      });
      bumpStats();
      markReady();

      state.onQuit(() => {
        delete entitiesRef.current[state.id];
        setPlayers((prev) => prev.filter((p) => p.state.id !== state.id));
        bumpStats();
      });
    });

    cleanupJoinRef.current = unsubscribe;

    joinFallbackTimerRef.current = setTimeout(() => {
      if (playersRef.current.filter((p) => !isBotPlayer(p.state)).length === 0) {
        startLocalFallback();
      }
    }, PLAYER_JOIN_TIMEOUT_MS);
  }, [
    bumpStats,
    markReady,
    onQuote,
    onRoomCodeChange,
    onRoomExpired,
    onRoomFull,
    requestedRoomCode,
    startLocalFallback,
  ]);

  useEffect(() => {
    if (!started || startedRef.current) return;
    startedRef.current = true;
    startMatch();
  }, [started, startMatch]);

  useEffect(() => {
    return () => {
      if (joinFallbackTimerRef.current) {
        clearTimeout(joinFallbackTimerRef.current);
      }
      if (bulletSyncTimerRef.current) {
        clearTimeout(bulletSyncTimerRef.current);
      }
      if (hitSyncTimerRef.current) {
        clearTimeout(hitSyncTimerRef.current);
      }
      if (typeof cleanupJoinRef.current === "function") {
        cleanupJoinRef.current();
      }
    };
  }, []);

  const [networkBullets, setNetworkBullets] = useMultiplayerState(
    "bullets",
    []
  );
  const [networkHits, setNetworkHits] = useMultiplayerState("hits", []);

  const onFire = useCallback((bullet) => {
    setBullets((prev) => {
      if (prev.length >= MAX_ACTIVE_BULLETS) return prev;
      if (prev.some((b) => b.id === bullet.id)) return prev;
      return [...prev, bullet];
    });
  }, []);

  const handleSwapWeapon = useCallback(
    (playerId, pickupId) => {
      const playerEntry = playersRef.current.find((p) => p.state.id === playerId);
      if (!playerEntry) return;
      const pickup = pickupsRef.current.find((pk) => pk.id === pickupId);
      if (!pickup) return;

      const oldWeapon = getStat(playerEntry.state, "weapon", "AK");
      const newWeapon = pickup.weapon;
      playerEntry.state.setState("weapon", newWeapon);
      bumpStats();

      if (newWeapon === "WaterGun") {
        playSound("/audios/watergun/ali-vem-agua.mp3", 0.75);
        onQuote?.({
          id: Date.now() + Math.random(),
          event: "kill",
          text: "Ali vem água!",
        });
      }

      setPickups((prev) =>
        prev.map((pk) =>
          pk.id === pickupId ? { ...pk, weapon: oldWeapon } : pk
        )
      );
    },
    [bumpStats, onQuote]
  );

  const handleObstaclesReady = useCallback((obstacles) => {
    obstaclesRef.current = obstacles;
  }, []);

  const onExpireBullet = useCallback((bulletId) => {
    setBullets((prev) => prev.filter((b) => b.id !== bulletId));
  }, []);

  const onHit = useCallback((bulletId, position) => {
    if (hitBulletIdsRef.current.has(bulletId)) return;
    hitBulletIdsRef.current.add(bulletId);
    setBullets((prev) => prev.filter((b) => b.id !== bulletId));
    setHits((prev) => {
      if (prev.some((h) => h.id === bulletId)) return prev;
      const next = prev.length >= MAX_ACTIVE_HITS ? prev.slice(1) : prev;
      return [...next, { id: bulletId, position }];
    });
  }, []);

  const onHitEnded = useCallback((hitId) => {
    setHits((prev) => prev.filter((h) => h.id !== hitId));
    hitBulletIdsRef.current.delete(hitId);
  }, []);

  const onKilled = useCallback(
    (_victim, killer) => {
      const killerPlayer = playersRef.current.find((p) => p.state.id === killer);
      if (killerPlayer) {
        const currentKills = getStat(killerPlayer.state, "kills", 0);
        killerPlayer.state.setState("kills", currentKills + 1);
        bumpStats();
        triggerSmzinhoQuote("kill", onQuote);
      }
    },
    [bumpStats, onQuote]
  );

  useEffect(() => {
    latestBulletsRef.current = bullets;
    if (!started || localMode || !isHost()) return;
    if (bulletSyncTimerRef.current) return;
    bulletSyncTimerRef.current = setTimeout(() => {
      bulletSyncTimerRef.current = null;
      setNetworkBullets(latestBulletsRef.current);
    }, NETWORK_SYNC_INTERVAL_MS);
  }, [bullets, started, localMode, setNetworkBullets]);

  useEffect(() => {
    latestHitsRef.current = hits;
    if (!started || localMode || !isHost()) return;
    if (hitSyncTimerRef.current) return;
    hitSyncTimerRef.current = setTimeout(() => {
      hitSyncTimerRef.current = null;
      setNetworkHits(latestHitsRef.current);
    }, NETWORK_SYNC_INTERVAL_MS);
  }, [hits, started, localMode, setNetworkHits]);

  const myPlayerId = localMode ? "local-player" : myPlayer()?.id;
  const visibleBullets = effectiveIsHost ? bullets : networkBullets;
  const visibleHits = effectiveIsHost ? hits : networkHits;

  return (
    <>
      <ResponsiveCamera />
      <Map onObstaclesReady={handleObstaclesReady} />
      {pickups.map((pickup) => (
        <WeaponPickup
          key={pickup.id}
          weapon={pickup.weapon}
          position={pickup.position}
        />
      ))}
      {players.map(({ state, joystick }) => {
        const isUserPlayer =
          !isBotPlayer(state) && (state.isLocal || state.id === myPlayerId);
        return (
          <SoldierController
            key={state.id}
            state={state}
            userPlayer={isUserPlayer}
            isLocalHost={effectiveIsHost}
            isLocalMode={localMode}
            joystick={joystick}
            mobileInputRef={isUserPlayer ? mobileInputRef : undefined}
            entitiesRef={entitiesRef}
            obstaclesRef={obstaclesRef}
            pickupsRef={pickupsRef}
            onKilled={onKilled}
            onFire={onFire}
            onSwapWeapon={handleSwapWeapon}
            onNearbyPickupChange={isUserPlayer ? onNearbyPickupChange : undefined}
            onStatsChange={bumpStats}
            onQuote={onQuote}
            downgradedPerformance={downgradedPerformance}
          />
        );
      })}

      {visibleBullets.map((bullet) => (
        <Bullet
          key={bullet.id}
          {...bullet}
          isLocalHost={effectiveIsHost}
          onHit={onHit}
          onExpire={onExpireBullet}
        />
      ))}

      {visibleHits.map((hit) => (
        <BulletHit
          key={hit.id}
          {...hit}
          onEnded={onHitEnded}
        />
      ))}

      <Environment preset="sunset" resolution={64} />
    </>
  );
};
