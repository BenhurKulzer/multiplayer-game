import { useState } from "react";

import {
  MAX_ROOM_PLAYERS,
  getTeamColor,
  getTeamLabel,
  getWeaponConfig,
} from "../gameConfig";

export const Leaderboard = ({
  players = [],
  botCount = 0,
  roomCode = "",
  canManageBots = false,
  onAddBot,
  onRemoveBot,
}) => {
  const [copied, setCopied] = useState(false);
  const isRoomFull = players.length >= MAX_ROOM_PLAYERS;

  const handleCopyRoom = async () => {
    if (!roomCode) return;
    const url = `${window.location.origin}${window.location.pathname}#r=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: copy plain room code
      try {
        await navigator.clipboard.writeText(roomCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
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
      {/* Team Scoreboard */}
      <div className="pointer-events-none fixed top-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/15 bg-zinc-900/75 px-4 py-1 text-xs font-extrabold text-white shadow-lg backdrop-blur-sm">
        <span className="text-blue-400">AZUL</span>
        <span className="rounded bg-blue-500/25 px-2 py-0.5 tabular-nums text-blue-200">
          {blueKills}
        </span>
        <span className="text-zinc-400">×</span>
        <span className="rounded bg-red-500/25 px-2 py-0.5 tabular-nums text-red-200">
          {redKills}
        </span>
        <span className="text-red-400">VERMELHO</span>
      </div>

      {/* Players List */}
      <div className="pointer-events-none fixed top-12 left-0 right-0 z-10 flex flex-wrap gap-2.5 px-4 pr-64">
        {players.map((player) => {
          const teamColor = getTeamColor(player.team, player.color);
          const teamLabel = getTeamLabel(player.team);
          const weaponLabel = getWeaponConfig(player.weapon).label;

          return (
            <div
              key={player.id}
              className={`flex min-w-[155px] items-center gap-2 rounded-lg bg-white/75 p-2 shadow-sm backdrop-blur-sm ${
                player.isMe ? "ring-2 ring-cyan-400" : ""
              }`}
            >
              {player.icon ? (
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 bg-gray-900 text-base text-white"
                  style={{ borderColor: teamColor }}
                >
                  {player.icon}
                </div>
              ) : player.photo ? (
                <img
                  src={player.photo}
                  alt={player.name}
                  className="h-9 w-9 shrink-0 rounded-full border-2 object-cover"
                  style={{ borderColor: teamColor }}
                />
              ) : (
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 bg-gray-800 text-base text-white"
                  style={{ borderColor: teamColor }}
                >
                  {player.isBot ? "🤖" : player.name?.[0]?.toUpperCase() || "?"}
                </div>
              )}
              <div className="min-w-0 flex-grow">
                <div className="flex items-center gap-1">
                  <h2 className="truncate text-xs font-bold text-gray-900">
                    {player.name}
                  </h2>
                  {player.isMe && (
                    <span className="shrink-0 rounded bg-cyan-500/20 px-1 py-0.5 text-[9px] font-bold text-cyan-900">
                      você
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-[11px] font-medium text-gray-800">
                  <span>🔫 {player.kills}</span>
                  <span>💀 {player.deaths}</span>
                  {teamLabel && (
                    <span
                      className="rounded px-1 py-0.5 text-[9px] font-bold text-white"
                      style={{ backgroundColor: teamColor }}
                    >
                      {teamLabel}
                    </span>
                  )}
                </div>
                <div className="truncate text-[10px] font-semibold text-gray-600">
                  {weaponLabel}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Room Share + Bot Controls */}
      <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
        {roomCode && (
          <button
            type="button"
            onClick={handleCopyRoom}
            title="Clique para copiar o link da sala"
            className="flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-zinc-900/80 px-2.5 py-1.5 text-xs font-bold text-cyan-200 shadow-sm backdrop-blur-sm transition hover:bg-zinc-800"
          >
            <span className="font-mono tracking-wider">{roomCode}</span>
            <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] text-cyan-300">
              {copied ? "Copiado!" : "Copiar link"}
            </span>
          </button>
        )}
        {canManageBots && (
          <div className="flex items-center gap-1 rounded-lg bg-white/75 p-1 shadow-sm backdrop-blur-sm">
            <button
              type="button"
              className="rounded-md px-2.5 py-1 text-xs font-semibold text-gray-900 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              onClick={onRemoveBot}
              disabled={botCount === 0}
            >
              − Bot
            </button>
            <span className="min-w-[3.25rem] text-center text-xs font-bold tabular-nums text-gray-800">
              {botCount} {botCount === 1 ? "bot" : "bots"} · {players.length}/{MAX_ROOM_PLAYERS}
            </span>
            <button
              type="button"
              className="rounded-md px-2.5 py-1 text-xs font-semibold text-gray-900 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              onClick={onAddBot}
              disabled={isRoomFull}
              title={isRoomFull ? "Sala cheia" : "Adicionar bot"}
            >
              + Bot
            </button>
          </div>
        )}
        <button
          type="button"
          className="rounded-lg bg-black/35 p-1.5 text-white transition hover:bg-black/55"
          aria-label="Tela cheia"
          onClick={() => {
            if (document.fullscreenElement) {
              document.exitFullscreen();
            } else {
              document.documentElement.requestFullscreen();
            }
          }}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="h-5 w-5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15"
            />
          </svg>
        </button>
      </div>

      <div className="pointer-events-none fixed bottom-4 left-4 z-10 rounded-md bg-black/45 px-3 py-1.5 text-xs text-white backdrop-blur-sm">
        WASD / Setas: mover · Espaço: atirar · E: trocar arma
      </div>
    </>
  );
};
