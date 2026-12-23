import { Suspense, useCallback, useEffect, useRef, useState } from "react";

import { Loader, PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { Physics } from "@react-three/rapier";

import { Experience, isRoomExpiredError } from "./components/Experience";
import { Leaderboard } from "./components/Leaderboard";
import { MobileControls } from "./components/MobileControls";
import {
  AVATAR_ICONS,
  PLAYER_COLORS,
  StartScreen,
} from "./components/StartScreen";
import {
  enterFullscreen,
  isMobileDevice,
  isTouchCapableDevice,
} from "./fullscreen";
import { MAX_ROOM_PLAYERS, getWeaponConfig } from "./gameConfig";

const readRoomCodeFromUrl = () => {
  try {
    const hashMatch = window.location.hash.match(/r=([A-Za-z0-9]+)/i);
    if (hashMatch) return hashMatch[1].toUpperCase();
    const params = new URLSearchParams(window.location.search);
    const queryCode = params.get("r");
    if (queryCode) return queryCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
    return "";
  } catch {
    return "";
  }
};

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
  const [isMobile] = useState(isMobileDevice);
  const [isTouch, setIsTouch] = useState(isTouchCapableDevice);
  const [profile, setProfile] = useState(loadInitialProfile);
  const [requestedRoomCode, setRequestedRoomCode] = useState(
    readRoomCodeFromUrl
  );
  const [joinMode, setJoinMode] = useState(() =>
    readRoomCodeFromUrl() ? "join" : "create"
  );
  const [activeRoomCode, setActiveRoomCode] = useState("");
  const [roomFullMessage, setRoomFullMessage] = useState("");
  const [roomExpired, setRoomExpired] = useState(false);
  const [initialBotCount, setInitialBotCount] = useState(2);
  const [startRequested, setStartRequested] = useState(false);
  const [gameReady, setGameReady] = useState(false);
  const [playersSummary, setPlayersSummary] = useState([]);
  const [canManageBots, setCanManageBots] = useState(false);
  const [activeQuote, setActiveQuote] = useState(null);
  const [nearbyPickup, setNearbyPickup] = useState(null);
  const quoteTimerRef = useRef(null);
  const botActionsRef = useRef({ addBot: () => {}, removeBot: () => {} });
  const mobileInputRef = useRef({
    moving: false,
    angle: null,
    firing: false,
    swapRequested: false,
  });

  useEffect(() => {
    const onFirstTouch = (e) => {
      if (e.pointerType === "touch" || e.type === "touchstart") {
        setIsTouch(true);
      }
    };
    window.addEventListener("pointerdown", onFirstTouch, { passive: true });
    window.addEventListener("touchstart", onFirstTouch, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstTouch);
      window.removeEventListener("touchstart", onFirstTouch);
    };
  }, []);

  // Block pinch-zoom and double-tap zoom on mobile browsers (including iOS Safari)
  useEffect(() => {
    const isEditable = (target) =>
      target instanceof HTMLElement &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable);

    let lastTouchEnd = 0;

    const preventZoom = (e) => {
      e.preventDefault();
    };

    const onTouchMove = (e) => {
      if (e.scale !== undefined && e.scale !== 1) {
        e.preventDefault();
      }
    };

    const onTouchEnd = (e) => {
      if (isEditable(e.target)) return;
      const now = Date.now();
      if (now - lastTouchEnd <= 320) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    };

    const onWheel = (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
      }
    };

    document.addEventListener("gesturestart", preventZoom, { passive: false });
    document.addEventListener("gesturechange", preventZoom, { passive: false });
    document.addEventListener("gestureend", preventZoom, { passive: false });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("touchend", onTouchEnd, { passive: false });
    window.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      document.removeEventListener("gesturestart", preventZoom);
      document.removeEventListener("gesturechange", preventZoom);
      document.removeEventListener("gestureend", preventZoom);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("wheel", onWheel);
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

  const handleRoomCodeChange = useCallback((code) => {
    const clean = String(code || "").trim().toUpperCase();
    setActiveRoomCode(clean);
    if (clean) {
      try {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}#r=${clean}`
        );
      } catch {
        // ignore history API errors
      }
    }
  }, []);

  const handleJoinError = useCallback((msg) => {
    setRoomFullMessage(msg || "Não foi possível entrar na sala.");
    setStartRequested(false);
    setGameReady(false);
  }, []);

  const handleStart = useCallback(() => {
    if (isMobileDevice()) {
      enterFullscreen();
    }
    setRoomFullMessage("");
    setStartRequested(true);
  }, []);

  const handleRoomFull = useCallback((msg) => {
    setRoomFullMessage(msg || "Sala cheia!");
    setStartRequested(false);
    setGameReady(false);
  }, []);

  const handleRoomExpired = useCallback(() => {
    setRoomExpired(true);
    setStartRequested(false);
    setGameReady(false);
  }, []);

  const handleRestartNewRoom = useCallback(() => {
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    window.location.replace(cleanUrl);
  }, []);

  useEffect(() => {
    const onUnhandledRejection = (event) => {
      if (isRoomExpiredError(event?.reason)) {
        handleRoomExpired();
      }
    };
    const onWindowError = (event) => {
      if (isRoomExpiredError(event?.error || event?.message)) {
        handleRoomExpired();
      }
    };
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    window.addEventListener("error", onWindowError);
    return () => {
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      window.removeEventListener("error", onWindowError);
    };
  }, [handleRoomExpired]);

  const handleReady = useCallback(() => {
    setGameReady(true);
  }, []);

  const handleQuote = useCallback((quote) => {
    setActiveQuote(quote);
    if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    quoteTimerRef.current = setTimeout(() => {
      setActiveQuote(null);
    }, 2400);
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

      {!gameReady && !roomExpired && (
        <StartScreen
          profile={profile}
          onProfileChange={handleProfileChange}
          roomCode={requestedRoomCode}
          onRoomCodeChange={setRequestedRoomCode}
          joinMode={joinMode}
          onJoinModeChange={(nextMode) => {
            setJoinMode(nextMode);
            setRoomFullMessage("");
          }}
          botCount={initialBotCount}
          onBotCountChange={setInitialBotCount}
          maxBots={MAX_ROOM_PLAYERS - 1}
          roomFullMessage={roomFullMessage}
          onStart={handleStart}
          isStarting={startRequested && !gameReady}
          isTouch={isTouch}
        />
      )}

      {roomExpired && (
        <div className="fixed inset-0 z-[999999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-amber-400/40 bg-zinc-900/95 p-5 text-center text-white shadow-2xl">
            <div className="mb-2 text-3xl">⏳</div>
            <h2 className="text-lg font-extrabold tracking-tight text-amber-300">
              Sala expirada
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
              O limite diário ou a cota desta sala foi atingida. Clique abaixo para iniciar uma nova sala.
            </p>
            <button
              type="button"
              onClick={handleRestartNewRoom}
              className="mt-4 w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-extrabold text-zinc-950 transition hover:bg-cyan-400 active:scale-[0.98]"
            >
              Iniciar nova sala
            </button>
          </div>
        </div>
      )}

      {gameReady && (
        <Leaderboard
          players={playersSummary}
          botCount={botCount}
          roomCode={activeRoomCode}
          canManageBots={canManageBots}
          isTouch={isTouch}
          onAddBot={() => botActionsRef.current.addBot()}
          onRemoveBot={() => botActionsRef.current.removeBot()}
        />
      )}

      {/* Minimal current weapon pill */}
      {gameReady && myWeaponCfg && (
        <div
          className={`pointer-events-none fixed z-10 flex items-center gap-1.5 rounded-full border border-white/15 bg-zinc-900/70 px-2.5 py-1 text-[11px] font-bold text-white shadow-md backdrop-blur-sm ${
            isTouch ? "left-2.5" : "bottom-3 right-3"
          }`}
          style={
            isTouch
              ? {
                  top: "calc(max(0.5rem, env(safe-area-inset-top)) + 2.35rem)",
                  left: "max(0.6rem, env(safe-area-inset-left))",
                }
              : undefined
          }
        >
          <span>{myWeaponCfg.label}</span>
          <span className="text-[10px] font-semibold text-zinc-300">
            {myWeaponCfg.damage}
            {myWeaponCfg.pellets > 1 ? `×${myWeaponCfg.pellets}` : ""}
          </span>
        </div>
      )}

      {/* Desktop-only swap prompt (touch shows contextual swap button) */}
      {gameReady && !isTouch && nearbyPickup && (
        <div className="pointer-events-none fixed bottom-12 left-1/2 z-20 -translate-x-1/2 rounded-full border border-amber-400/50 bg-zinc-900/85 px-3 py-1 text-xs font-bold text-amber-200 shadow-lg backdrop-blur-sm">
          <span className="mr-1 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] text-zinc-950">
            E
          </span>
          {getWeaponConfig(nearbyPickup.weapon).label}
        </div>
      )}

      {/* Minimal quote toast */}
      {gameReady && activeQuote && (
        <div
          key={activeQuote.id}
          className={`pointer-events-none fixed left-1/2 z-20 max-w-[82vw] -translate-x-1/2 truncate rounded-full border border-white/15 bg-zinc-900/80 px-3 py-1 text-xs font-bold text-white shadow-lg backdrop-blur-sm ${
            isTouch ? "" : "bottom-4"
          }`}
          style={
            isTouch
              ? {
                  top: "calc(max(0.5rem, env(safe-area-inset-top)) + 4.3rem)",
                }
              : undefined
          }
        >
          <span className="mr-1">
            {activeQuote.event === "kill"
              ? "🔥"
              : activeQuote.event === "dead"
                ? "💀"
                : "😱"}
          </span>
          “{activeQuote.text}”
        </div>
      )}

      {gameReady && isTouch && (
        <MobileControls
          inputRef={mobileInputRef}
          nearbyPickup={nearbyPickup}
        />
      )}

      <Canvas
        shadows={!isMobile && !downgradedPerformance}
        camera={{ position: [0, 22, 18], fov: 35, near: 1 }}
        dpr={isMobile ? 1 : [1, 1.25]}
        gl={{ antialias: !isMobile, powerPreference: "high-performance" }}
        resize={{ scroll: false, debounce: { resize: 50 } }}
      >
        <color attach="background" args={["#242424"]} />

        <PerformanceMonitor
          onDecline={() => setDowngradedPerformance(true)}
        />

        <Suspense>
          <Physics>
            <Experience
              downgradedPerformance={downgradedPerformance}
              started={startRequested}
              playerProfile={profile}
              initialBotCount={joinMode === "create" ? initialBotCount : 0}
              requestedRoomCode={joinMode === "join" ? requestedRoomCode : ""}
              mobileInputRef={mobileInputRef}
              onReady={handleReady}
              onRoomCodeChange={handleRoomCodeChange}
              onRoomFull={handleRoomFull}
              onJoinError={handleJoinError}
              onRoomExpired={handleRoomExpired}
              onPlayersChange={setPlayersSummary}
              onCanManageBotsChange={setCanManageBots}
              onQuote={handleQuote}
              onNearbyPickupChange={setNearbyPickup}
              botActionsRef={botActionsRef}
            />
          </Physics>
        </Suspense>

        {!isMobile && !downgradedPerformance && (
          <EffectComposer enableNormalPass={false} multisampling={0}>
            <Bloom luminanceThreshold={1} intensity={0.85} mipmapBlur />
          </EffectComposer>
        )}
      </Canvas>
    </>
  );
}

export default App;
