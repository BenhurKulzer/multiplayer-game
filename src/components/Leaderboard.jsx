import { useEffect, useState } from "react";

import {
  MAX_ROOM_PLAYERS,
  getTeamColor,
  getTeamLabel,
  getWeaponConfig,
} from "../gameConfig";
import { isFullscreenActive, toggleFullscreen } from "../fullscreen";

export const Leaderboard = ({
  players = [],
  botCount = 0,
  roomCode = "",
  canManageBots = false,
  isTouch = false,
  onAddBot,
  onRemoveBot,
}) => {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [fullscreen, setFullscreen] = useState(isFullscreenActive);
  const isRoomFull = players.length >= MAX_ROOM_PLAYERS;

  useEffect(() => {
    const syncFullscreen = () => setFullscreen(isFullscreenActive());
    document.addEventListener("fullscreenchange", syncFullscreen);
    document.addEventListener("webkitfullscreenchange", syncFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      document.removeEventListener("webkitfullscreenchange", syncFullscreen);
    };
  }, []);

  const handleCopyRoom = async () => {
    if (!roomCode) return;
    const url = `${window.location.origin}${window.location.pathname}#r=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        await navigator.clipboard.writeText(roomCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        // ignore clipboard error
      }
    }
  };

  const blueKills = players
    .filter((p) => p.team === "blue")
    .reduce((sum, p) => sum + (p.kills || 0), 0);
  const redKills = players
    .filter((p) => p.team === "red")
    .reduce((sum, p) => sum + (p.kills || 0), 0);

  return (
    <>
      {/* Minimal top HUD bar */}
      <div
        className="pointer-events-none fixed left-0 right-0 top-0 z-10 flex items-start justify-between gap-2 px-2.5 pt-2"
        style={{
          paddingTop: "max(0.5rem, env(safe-area-inset-top))",
          paddingLeft: "max(0.6rem, env(safe-area-inset-left))",
          paddingRight: "max(0.6rem, env(safe-area-inset-right))",
        }}
      >
        {/* Left: collapsible players toggle */}
        <div className="pointer-events-auto relative">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label="Jogadores"
            aria-expanded={expanded}
            className="flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-zinc-900/70 px-2.5 text-xs font-bold text-white shadow-md backdrop-blur-sm transition hover:bg-zinc-800/85 active:scale-95"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-3.5 w-3.5 text-cyan-300"
            >
              <path d="M10 9a3 3 0 100-6 3 3 0 000 6zM6 8a2 2 0 11-4 0 2 2 0 014 0zM1.49 15.326a.78.78 0 01-.358-.442 3 3 0 014.308-3.516 6.484 6.484 0 00-1.905 3.959c-.023.222-.014.442.025.654a4.97 4.97 0 01-2.07-.655zM16.44 15.98a4.97 4.97 0 002.07-.654.78.78 0 00.357-.442 3 3 0 00-4.308-3.517 6.484 6.484 0 011.907 3.96 2.32 2.32 0 01-.026.654zM18 8a2 2 0 11-4 0 2 2 0 014 0zM5.304 16.19a.844.844 0 01-.277-.71 5 5 0 019.947 0 .843.843 0 01-.277.71A6.975 6.975 0 0110 18a6.974 6.974 0 01-4.696-1.81z" />
            </svg>
            <span className="tabular-nums">{players.length}</span>
          </button>

          {expanded && (
            <div className="mt-1.5 flex max-h-[55dvh] w-52 flex-col gap-1 overflow-y-auto rounded-xl border border-white/15 bg-zinc-900/88 p-1.5 text-white shadow-xl backdrop-blur-md">
              {players.map((player) => {
                const teamColor = getTeamColor(player.team, player.color);
                const teamLabel = getTeamLabel(player.team);
                const weaponLabel = getWeaponConfig(player.weapon).label;

                return (
                  <div
                    key={player.id}
                    className={`flex items-center gap-2 rounded-lg bg-white/8 px-2 py-1 ${
                      player.isMe ? "ring-1 ring-cyan-400" : ""
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: teamColor }}
                      title={teamLabel}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-bold leading-tight">
                        {player.name}
                        {player.isMe ? " (você)" : ""}
                      </div>
                      <div className="truncate text-[9px] text-zinc-400">
                        {weaponLabel}
                      </div>
                    </div>
                    <div className="shrink-0 text-[10px] font-semibold tabular-nums text-zinc-200">
                      {player.kills}/{player.deaths}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Center: ultra-compact team scoreboard */}
        <div className="flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-zinc-900/70 px-3 text-xs font-extrabold text-white shadow-md backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full bg-blue-500" />
          <span className="tabular-nums text-blue-200">{blueKills}</span>
          <span className="text-zinc-500">×</span>
          <span className="tabular-nums text-red-200">{redKills}</span>
          <span className="h-2 w-2 rounded-full bg-red-500" />
        </div>

        {/* Right: compact room code + bot controls + fullscreen */}
        <div className="pointer-events-auto flex items-center gap-1">
          {roomCode && (
            <button
              type="button"
              onClick={handleCopyRoom}
              title="Copiar link da sala"
              className="flex h-8 items-center gap-1.5 rounded-full border border-cyan-400/35 bg-zinc-900/70 px-2.5 text-[11px] font-bold text-cyan-200 shadow-md backdrop-blur-sm transition hover:bg-zinc-800/85 active:scale-95"
            >
              <span className="font-mono tracking-wider">{roomCode}</span>
              {!isTouch && (
                <span className="text-[10px] font-semibold text-cyan-300/90">
                  {copied ? "Copiado!" : "· Copiar link"}
                </span>
              )}
              <span className="text-[10px] text-cyan-300">
                {copied ? "✓" : "⧉"}
              </span>
            </button>
          )}

          {canManageBots && (
            <div className="flex h-8 items-center gap-0.5 rounded-full border border-white/15 bg-zinc-900/70 px-1 text-white shadow-md backdrop-blur-sm">
              <button
                type="button"
                className="flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold transition hover:bg-white/15 disabled:opacity-35"
                onClick={onRemoveBot}
                disabled={botCount === 0}
                aria-label="Remover bot"
              >
                −
              </button>
              <span
                className="min-w-[1.5rem] text-center text-[11px] font-bold tabular-nums"
                title={`${botCount} bots · ${players.length}/${MAX_ROOM_PLAYERS}`}
              >
                🤖{botCount}
              </span>
              <button
                type="button"
                className="flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold transition hover:bg-white/15 disabled:opacity-35"
                onClick={onAddBot}
                disabled={isRoomFull}
                aria-label="Adicionar bot"
              >
                +
              </button>
            </div>
          )}

          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-zinc-900/70 text-white shadow-md backdrop-blur-sm transition hover:bg-zinc-800/85 active:scale-95"
            aria-label={fullscreen ? "Sair da tela cheia" : "Tela cheia"}
            onClick={() => toggleFullscreen()}
          >
            {fullscreen ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.8}
                stroke="currentColor"
                className="h-4 w-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25"
                />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.8}
                stroke="currentColor"
                className="h-4 w-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15"
                />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Desktop keyboard hint only */}
      {!isTouch && (
        <div className="pointer-events-none fixed bottom-3 left-3 z-10 rounded-full bg-black/45 px-2.5 py-1 text-[11px] text-white/85 backdrop-blur-sm">
          WASD: mover · Espaço: atirar · E: trocar
        </div>
      )}
    </>
  );
};
