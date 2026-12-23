import { useCallback, useEffect, useRef, useState } from "react";

import { Environment } from "@react-three/drei";
import { useThree } from "@react-three/fiber";

import {
  MAX_ROOM_PLAYERS,
  getTeamColor,
  pickBalancedTeam,
  pickRandomFunnyName,
  pickRandomWeapon,
} from "../gameConfig";
import {
  createGuestSession,
  createHostSession,
  generateRoomCode,
} from "../network";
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
const MAX_ACTIVE_BULLETS = 28;
const MAX_ACTIVE_HITS = 12;
const NETWORK_SYNC_INTERVAL_MS = 50;

export const isRoomExpiredError = () => false;

const createMemoryState = (
  id,
  data,
  { isBot = false, isLocal = false, onStateChange } = {}
) => ({
  id,
  isBot,
  isLocal,
  state: data,
  getProfile: () => ({ ...data.profile }),
  getState: (key) => data[key],
  setState: (key, value) => {
    data[key] = value;
    onStateChange?.(key, value);
  },
  onQuit: () => () => {},
});

const round2 = (v) =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : v;

const serializePlayer = ({ state }) => {
  const pos = getStat(state, "pos", null);
  return {
    id: state.id,
    isBot: isBotPlayer(state),
    health: getStat(state, "health", 100),
    deaths: getStat(state, "deaths", 0),
    kills: getStat(state, "kills", 0),
    dead: !!getStat(state, "dead", false),
    pos: pos ? { x: round2(pos.x), y: round2(pos.y), z: round2(pos.z) } : null,
    rotY: round2(getStat(state, "rotY", 0)),
    anim: getStat(state, "anim", "Idle"),
    team: getStat(state, "team", "blue"),
    weapon: getStat(state, "weapon", "AK"),
    profile: getStat(state, "profile", null),
    customProfile: getStat(state, "customProfile", null),
  };
};

const getPickupsSignature = (list) =>
  list.map((pk) => `${pk.id}:${pk.weapon}`).join("|");

const getBulletIdsSignature = (list) =>
  list.map((b) => b.id).join("|");

const getHitIdsSignature = (list) =>
  list.map((h) => h.id).join("|");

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
  onJoinError,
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
  const [role, setRole] = useState("host"); // "host" | "guest"
  const [myPlayerId, setMyPlayerId] = useState("local-player");

  const sessionRef = useRef(null);
  const playersRef = useRef([]);
  const pickupsRef = useRef([]);
  const bulletsRef = useRef([]);
  const hitsRef = useRef([]);
  const entitiesRef = useRef({});
  const obstaclesRef = useRef([]);
  const botsInitializedRef = useRef(false);
  const botCounterRef = useRef(0);
  const startedRef = useRef(false);
  const cancelledRef = useRef(false);
  const localModeRef = useRef(false);
  const roleRef = useRef("host");
  const myPlayerIdRef = useRef("local-player");
  const hitBulletIdsRef = useRef(new Set());
  const readyCalledRef = useRef(false);
  const lastPickupsSigRef = useRef("");
  const lastBulletsSigRef = useRef("");
  const lastHitsSigRef = useRef("");

  const effectiveIsHost = localMode || role === "host";
  const playerProfileRef = useRef(playerProfile);
  playerProfileRef.current = playerProfile;
  playersRef.current = players;
  pickupsRef.current = pickups;
  bulletsRef.current = bullets;
  hitsRef.current = hits;
  localModeRef.current = localMode;
  roleRef.current = role;
  myPlayerIdRef.current = myPlayerId;

  const markReady = useCallback(() => {
    if (readyCalledRef.current) return;
    readyCalledRef.current = true;
    onReady?.();
  }, [onReady]);

  const bumpStats = useCallback(() => {
    setStatsVersion((v) => v + 1);
  }, []);

  const buildLocalProfile = useCallback(() => {
    const chosen = playerProfileRef.current || {};
    return {
      name: chosen.name?.trim() || pickRandomFunnyName(),
      color: chosen.color || "#06b6d4",
      icon: chosen.icon || "🪖",
      photo: "",
    };
  }, []);

  useEffect(() => {
    onCanManageBotsChange?.(started && effectiveIsHost);
  }, [started, effectiveIsHost, onCanManageBotsChange]);

  useEffect(() => {
    if (!onPlayersChange) return;
    const currentMyId = myPlayerId;
    onPlayersChange(
      players.map(({ state }) => {
        const profile = getProfileInfo(state);
        const bot = isBotPlayer(state);
        const isMe = !bot && state.id === currentMyId;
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
  }, [players, statsVersion, myPlayerId, onPlayersChange]);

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
        rotY: 0,
        anim: "Idle",
        team,
        weapon,
        profile: {
          name: `Bot ${index}`,
          color: getTeamColor(team, BOT_COLORS[(index - 1) % BOT_COLORS.length]),
          photo: "",
        },
      };
      const botState = createMemoryState(`bot-${index}`, data, {
        isBot: true,
        onStateChange: (key) => {
          if (key !== "pos" && key !== "rotY" && key !== "anim") {
            bumpStats();
          }
        },
      });
      return { state: botState, joystick: null };
    },
    [bumpStats]
  );

  const addBot = useCallback(() => {
    if (!localModeRef.current && roleRef.current !== "host") return;
    if (playersRef.current.length >= MAX_ROOM_PLAYERS) return;
    const newBot = makeBotEntry();
    setPlayers((prev) => {
      if (prev.length >= MAX_ROOM_PLAYERS) return prev;
      if (prev.some((p) => p.state.id === newBot.state.id)) return prev;
      return [...prev, newBot];
    });
  }, [makeBotEntry]);

  const removeBot = useCallback(() => {
    if (!localModeRef.current && roleRef.current !== "host") return;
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

  const ensureLocalHostPlayer = useCallback(
    (playerId = "local-player") => {
      const resolvedProfile = buildLocalProfile();
      setMyPlayerId(playerId);
      myPlayerIdRef.current = playerId;

      setPlayers((prev) => {
        if (prev.some((p) => p.state.id === playerId)) return prev;
        const existingTeams = prev.map((p) => getStat(p.state, "team", "blue"));
        const team = pickBalancedTeam(existingTeams);
        const weapon = pickRandomWeapon();
        const data = {
          health: 100,
          deaths: 0,
          kills: 0,
          dead: false,
          pos: null,
          rotY: 0,
          anim: "Idle",
          team,
          weapon,
          profile: resolvedProfile,
          customProfile: resolvedProfile,
        };
        const localPlayer = createMemoryState(playerId, data, {
          isLocal: true,
          onStateChange: (key) => {
            if (key !== "pos" && key !== "rotY" && key !== "anim") {
              bumpStats();
            }
          },
        });
        return [{ state: localPlayer, joystick: null }, ...prev];
      });
    },
    [buildLocalProfile, bumpStats]
  );

  const startLocalFallback = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.destroy();
      sessionRef.current = null;
    }
    setLocalMode(true);
    localModeRef.current = true;
    setRole("host");
    roleRef.current = "host";
    ensureLocalHostPlayer("local-player");
    markReady();
  }, [ensureLocalHostPlayer, markReady]);

  const applyGuestSnapshot = useCallback(
    (snapshot) => {
      if (!snapshot) return;

      if (Array.isArray(snapshot.players)) {
        const incomingIds = new Set(snapshot.players.map((p) => p.id));
        const existingById = new globalThis.Map(
          playersRef.current.map((entry) => [entry.state.id, entry])
        );
        let listChanged = incomingIds.size !== playersRef.current.length;
        let statsChanged = listChanged;

        const nextPlayers = snapshot.players.map((snapPlayer) => {
          const isMe = snapPlayer.id === myPlayerIdRef.current;
          const existing = existingById.get(snapPlayer.id);
          if (existing) {
            const data = existing.state.state;
            existing.state.isLocal = isMe;
            if (
              data.health !== snapPlayer.health ||
              data.deaths !== snapPlayer.deaths ||
              data.kills !== snapPlayer.kills ||
              data.dead !== snapPlayer.dead ||
              data.team !== snapPlayer.team ||
              data.weapon !== snapPlayer.weapon ||
              data.profile?.name !== snapPlayer.profile?.name
            ) {
              statsChanged = true;
            }
            data.health = snapPlayer.health;
            data.deaths = snapPlayer.deaths;
            data.kills = snapPlayer.kills;
            data.dead = snapPlayer.dead;
            data.pos = snapPlayer.pos;
            data.rotY = snapPlayer.rotY;
            data.anim = snapPlayer.anim;
            data.team = snapPlayer.team;
            data.weapon = snapPlayer.weapon;
            data.profile = snapPlayer.profile;
            data.customProfile = snapPlayer.customProfile;
            return existing;
          }

          listChanged = true;
          const playerId = snapPlayer.id;
          const playerState = createMemoryState(
            playerId,
            {
              health: snapPlayer.health ?? 100,
              deaths: snapPlayer.deaths ?? 0,
              kills: snapPlayer.kills ?? 0,
              dead: !!snapPlayer.dead,
              pos: snapPlayer.pos ?? null,
              rotY: snapPlayer.rotY ?? 0,
              anim: snapPlayer.anim ?? "Idle",
              team: snapPlayer.team ?? "blue",
              weapon: snapPlayer.weapon ?? "AK",
              profile: snapPlayer.profile ?? null,
              customProfile: snapPlayer.customProfile ?? null,
              mobileInput: null,
            },
            {
              isBot: !!snapPlayer.isBot,
              isLocal: isMe,
              onStateChange: (key, value) => {
                if (
                  key === "mobileInput" &&
                  playerId === myPlayerIdRef.current
                ) {
                  sessionRef.current?.sendInput(value);
                }
              },
            }
          );
          return { state: playerState, joystick: null };
        });

        for (const oldEntry of playersRef.current) {
          if (!incomingIds.has(oldEntry.state.id)) {
            delete entitiesRef.current[oldEntry.state.id];
          }
        }

        if (listChanged) {
          setPlayers(nextPlayers);
        }
        if (statsChanged) {
          bumpStats();
        }
      }

      if (Array.isArray(snapshot.bullets)) {
        const nextBulletsSig = getBulletIdsSignature(snapshot.bullets);
        if (nextBulletsSig !== lastBulletsSigRef.current) {
          lastBulletsSigRef.current = nextBulletsSig;
          setBullets(snapshot.bullets);
        }
      }
      if (Array.isArray(snapshot.hits)) {
        const nextHitsSig = getHitIdsSignature(snapshot.hits);
        if (nextHitsSig !== lastHitsSigRef.current) {
          lastHitsSigRef.current = nextHitsSig;
          setHits(snapshot.hits);
        }
      }
      if (Array.isArray(snapshot.pickups)) {
        const nextPickupsSig = getPickupsSignature(snapshot.pickups);
        if (nextPickupsSig !== lastPickupsSigRef.current) {
          lastPickupsSigRef.current = nextPickupsSig;
          setPickups(snapshot.pickups);
        }
      }
    },
    [bumpStats]
  );

  const startMatch = useCallback(async () => {
    const cleanCode = requestedRoomCode?.trim().toUpperCase();

    if (cleanCode) {
      // Join existing WebRTC room as guest
      try {
        const guestSession = await createGuestSession({
          roomCode: cleanCode,
          profile: buildLocalProfile(),
          onPeerReady: (peerId) => {
            setRole("guest");
            roleRef.current = "guest";
            setMyPlayerId(peerId);
            myPlayerIdRef.current = peerId;
          },
          onWelcome: (msg) => {
            if (msg?.yourId) {
              setMyPlayerId(msg.yourId);
              myPlayerIdRef.current = msg.yourId;
            }
            onRoomCodeChange?.(msg?.roomCode || cleanCode);
            markReady();
          },
          onSnapshot: applyGuestSnapshot,
          onRoomFull: (msg) => {
            guestSession.destroy();
            sessionRef.current = null;
            startedRef.current = false;
            onRoomFull?.(msg);
          },
          onHostDisconnect: () => {
            onQuote?.({
              id: Date.now() + Math.random(),
              event: "dead",
              text: "Host desconectado — modo local ativado.",
            });
            startLocalFallback();
          },
        });

        if (cancelledRef.current) {
          guestSession.destroy();
          return;
        }
        sessionRef.current = guestSession;
        setRole("guest");
        roleRef.current = "guest";
        setMyPlayerId(guestSession.peerId);
        myPlayerIdRef.current = guestSession.peerId;
        onRoomCodeChange?.(cleanCode);
        markReady();
        return;
      } catch (err) {
        console.warn(
          "PeerJS WebRTC indisponível para entrar na sala:",
          err?.message || err
        );
        startedRef.current = false;
        onJoinError?.(
          `Não foi possível entrar na sala ${cleanCode}. Verifique o código ou se o host ainda está online.`
        );
        return;
      }
    }

    // Create new WebRTC room as host
    const roomCode = generateRoomCode();
    try {
      const hostSession = await createHostSession({
        roomCode,
        onGuestJoin: (guestId, guestProfile) => {
          if (playersRef.current.length >= MAX_ROOM_PLAYERS) {
            const botIndex = [...playersRef.current]
              .reverse()
              .findIndex((p) => isBotPlayer(p.state));
            if (botIndex !== -1) {
              const targetIdx = playersRef.current.length - 1 - botIndex;
              const removedBot = playersRef.current[targetIdx];
              delete entitiesRef.current[removedBot.state.id];
              setPlayers((prev) =>
                prev.filter((p) => p.state.id !== removedBot.state.id)
              );
              onQuote?.({
                id: Date.now() + Math.random(),
                event: "kill",
                text: "Bot substituído por novo jogador!",
              });
            } else {
              hostSession.kick(
                guestId,
                "Sala cheia! Todos os slots estão ocupados por jogadores."
              );
              return;
            }
          }

          const existingTeams = playersRef.current.map((p) =>
            getStat(p.state, "team", "blue")
          );
          const team = pickBalancedTeam(existingTeams);
          const weapon = pickRandomWeapon();
          const normalizedProfile = {
            name: guestProfile?.name?.trim() || pickRandomFunnyName(),
            color: guestProfile?.color || "#38bdf8",
            icon: guestProfile?.icon || "🪖",
            photo: "",
          };

          const guestState = createMemoryState(
            guestId,
            {
              health: 100,
              deaths: 0,
              kills: 0,
              dead: false,
              pos: null,
              rotY: 0,
              anim: "Idle",
              team,
              weapon,
              profile: normalizedProfile,
              customProfile: normalizedProfile,
              mobileInput: null,
            },
            {
              onStateChange: (key) => {
                if (
                  key !== "pos" &&
                  key !== "rotY" &&
                  key !== "anim" &&
                  key !== "mobileInput"
                ) {
                  bumpStats();
                }
              },
            }
          );

          setPlayers((prev) => {
            if (prev.some((p) => p.state.id === guestId)) return prev;
            return [...prev, { state: guestState, joystick: null }];
          });
          bumpStats();
          hostSession.sendTo(guestId, {
            type: "welcome",
            yourId: guestId,
            roomCode,
          });
        },
        onGuestLeave: (guestId) => {
          delete entitiesRef.current[guestId];
          setPlayers((prev) => prev.filter((p) => p.state.id !== guestId));
          bumpStats();
        },
        onGuestMessage: (guestId, data) => {
          if (data.type === "input") {
            const entry = playersRef.current.find((p) => p.state.id === guestId);
            if (entry) {
              entry.state.setState("mobileInput", data.input);
            }
          }
        },
      });

      if (cancelledRef.current) {
        hostSession.destroy();
        return;
      }
      sessionRef.current = hostSession;
      setRole("host");
      roleRef.current = "host";
      onRoomCodeChange?.(hostSession.roomCode);
      ensureLocalHostPlayer(hostSession.peerId);
      markReady();
    } catch (err) {
      console.warn(
        "PeerJS WebRTC indisponível para criar sala, iniciando em modo local:",
        err?.message || err
      );
      startLocalFallback();
    }
  }, [
    applyGuestSnapshot,
    buildLocalProfile,
    bumpStats,
    ensureLocalHostPlayer,
    markReady,
    onQuote,
    onRoomCodeChange,
    onRoomFull,
    onJoinError,
    requestedRoomCode,
    startLocalFallback,
  ]);

  useEffect(() => {
    if (!started || startedRef.current) return;
    startedRef.current = true;
    startMatch();
  }, [started, startMatch]);

  // Host broadcasts full room state snapshot over WebRTC DataChannels
  useEffect(() => {
    if (!started || localMode || role !== "host") return;
    const interval = setInterval(() => {
      const session = sessionRef.current;
      if (!session || session.role !== "host") return;
      session.broadcast({
        type: "snapshot",
        players: playersRef.current.map(serializePlayer),
        bullets: bulletsRef.current,
        hits: hitsRef.current,
        pickups: pickupsRef.current,
      });
    }, NETWORK_SYNC_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [started, localMode, role]);

  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
      if (sessionRef.current) {
        sessionRef.current.destroy();
        sessionRef.current = null;
      }
    };
  }, []);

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
        const isUserPlayer = !isBotPlayer(state) && state.id === myPlayerId;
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

      {bullets.map((bullet) => (
        <Bullet
          key={bullet.id}
          {...bullet}
          isLocalHost={effectiveIsHost}
          onHit={onHit}
          onExpire={onExpireBullet}
        />
      ))}

      {hits.map((hit) => (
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
