import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { Loader, PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { Physics } from "@react-three/rapier";

import { Experience } from "./components/Experience";
import { Leaderboard } from "./components/Leaderboard";
import { MAX_ROOM_PLAYERS, getWeaponConfig } from "./gameConfig";

const readRoomCodeFromHash = () => {
  try {
    const match = window.location.hash.match(/r=([A-Za-z0-9]+)/);
    return match ? match[1].toUpperCase() : "";
  } catch {
    return "";
  }
};
import {
  AVATAR_ICONS,
  PLAYER_COLORS,
  StartScreen,
} from "./components/StartScreen";

const PROFILE_STORAGE_KEY = "war-room-profile";

const loadInitialProfile = () => {
  try {
    const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        name: typeof parsed.name === "string" ? parsed.name : "",
        icon: AVATAR_ICONS.includes(parsed.icon)
          ? parsed.icon
          : AVATAR_ICONS[0],
        color: PLAYER_COLORS.includes(parsed.color)
          ? parsed.color
          : PLAYER_COLORS[0],
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    name: "",
    icon: AVATAR_ICONS[0],
    color: PLAYER_COLORS[0],
  };
};

function App() {
  const [downgradedPerformance, setDowngradedPerformance] = useState(false);
  const [fovSize, setFovSize] = useState(35);
  const [profile, setProfile] = useState(loadInitialProfile);
  const [requestedRoomCode, setRequestedRoomCode] = useState(
    readRoomCodeFromHash
  );
  const [activeRoomCode, setActiveRoomCode] = useState("");
  const [roomFullMessage, setRoomFullMessage] = useState("");
  const [initialBotCount, setInitialBotCount] = useState(2);
  const [startRequested, setStartRequested] = useState(false);
  const [gameReady, setGameReady] = useState(false);
  const [playersSummary, setPlayersSummary] = useState([]);
  const [canManageBots, setCanManageBots] = useState(false);
  const [activeQuote, setActiveQuote] = useState(null);
  const [nearbyPickup, setNearbyPickup] = useState(null);
  const quoteTimerRef = useRef(null);
  const botActionsRef = useRef({ addBot: () => {}, removeBot: () => {} });

  useEffect(() => {
    const updateFovBasedOnOrientationAndDeviceType = () => {
      const isMobile = window.innerWidth < 768;
      const isPortrait = window.innerHeight > window.innerWidth;

      if (isMobile && isPortrait) {
        setFovSize(70);
      } else {
        setFovSize(35);
      }
    };

    updateFovBasedOnOrientationAndDeviceType();
    window.addEventListener("resize", updateFovBasedOnOrientationAndDeviceType);

    return () => {
      window.removeEventListener(
        "resize",
        updateFovBasedOnOrientationAndDeviceType
      );
    };
  }, []);

  const handleProfileChange = useCallback((nextProfile) => {
    setProfile(nextProfile);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(nextProfile));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleStart = useCallback(() => {
    setRoomFullMessage("");
    setStartRequested(true);
  }, []);

  const handleRoomFull = useCallback((msg) => {
    setRoomFullMessage(msg || "Sala cheia!");
    setStartRequested(false);
    setGameReady(false);
  }, []);

  const handleReady = useCallback(() => {
    setGameReady(true);
  }, []);

  const handleQuote = useCallback((quote) => {
    setActiveQuote(quote);
    if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    quoteTimerRef.current = setTimeout(() => {
      setActiveQuote(null);
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    };
  }, []);

  const botCount = playersSummary.filter((p) => p.isBot).length;
  const myPlayerSummary = playersSummary.find((p) => p.isMe);
  const myWeaponCfg = myPlayerSummary
    ? getWeaponConfig(myPlayerSummary.weapon)
    : null;

  return (
    <>
      <Loader />

      {!gameReady && (
        <StartScreen
          profile={profile}
          onProfileChange={handleProfileChange}
          roomCode={requestedRoomCode}
          onRoomCodeChange={setRequestedRoomCode}
          botCount={initialBotCount}
          onBotCountChange={setInitialBotCount}
          maxBots={MAX_ROOM_PLAYERS - 1}
          roomFullMessage={roomFullMessage}
          onStart={handleStart}
          isStarting={startRequested && !gameReady}
        />
      )}

      {gameReady && (
        <Leaderboard
          players={playersSummary}
          botCount={botCount}
          roomCode={activeRoomCode}
          canManageBots={canManageBots}
          onAddBot={() => botActionsRef.current.addBot()}
          onRemoveBot={() => botActionsRef.current.removeBot()}
        />
      )}

      {gameReady && myWeaponCfg && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-10 rounded-xl border border-white/15 bg-zinc-900/80 px-3.5 py-2 text-right text-white shadow-lg backdrop-blur-sm">
          <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            Arma atual
          </div>
          <div className="text-sm font-extrabold">{myWeaponCfg.label}</div>
          <div className="text-[11px] text-zinc-300">
            Dano {myWeaponCfg.damage}
            {myWeaponCfg.pellets > 1 ? ` ×${myWeaponCfg.pellets}` : ""}
          </div>
        </div>
      )}

      {gameReady && nearbyPickup && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-amber-400/50 bg-zinc-900/90 px-3.5 py-1.5 text-xs font-bold text-amber-200 shadow-lg backdrop-blur-sm">
          Pressione <span className="rounded bg-amber-400 px-1.5 py-0.5 text-zinc-950">E</span>{" "}
          para trocar por {getWeaponConfig(nearbyPickup.weapon).label}
        </div>
      )}

      {gameReady && activeQuote && (
        <div
          key={activeQuote.id}
          className="pointer-events-none fixed bottom-6 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/20 bg-zinc-900/85 px-4 py-2 text-sm font-bold text-white shadow-xl backdrop-blur-sm"
        >
          <span className="mr-1.5">
            {activeQuote.event === "kill"
              ? "🔥"
              : activeQuote.event === "dead"
                ? "💀"
                : "😱"}
          </span>
          “{activeQuote.text}”
        </div>
      )}

      <Canvas
        shadows
        camera={{ position: [0, 22, 18], fov: fovSize, near: 1 }}
        dpr={[1, 1.25]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
      >
        <color attach="background" args={["#242424"]} />

        <PerformanceMonitor onDecline={() => setDowngradedPerformance(true)} />

        <Suspense>
          <Physics>
            <Experience
              downgradedPerformance={downgradedPerformance}
              started={startRequested}
              playerProfile={profile}
              initialBotCount={initialBotCount}
              requestedRoomCode={requestedRoomCode}
              onReady={handleReady}
              onRoomCodeChange={setActiveRoomCode}
              onRoomFull={handleRoomFull}
              onPlayersChange={setPlayersSummary}
              onCanManageBotsChange={setCanManageBots}
              onQuote={handleQuote}
              onNearbyPickupChange={setNearbyPickup}
              botActionsRef={botActionsRef}
            />
          </Physics>
        </Suspense>

        {!downgradedPerformance && playersSummary.length <= 4 && (
          <EffectComposer enableNormalPass={false} multisampling={0}>
            <Bloom luminanceThreshold={1} intensity={1.0} mipmapBlur />
          </EffectComposer>
        )}
      </Canvas>
    </>
  );
}

export default App;
