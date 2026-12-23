import { useMemo } from "react";

import { pickRandomFunnyName } from "../gameConfig";

const MIN_BOTS = 0;
const MAX_BOTS = 10;

export const AVATAR_ICONS = ["🪖", "🎯", "🎮", "🔥", "⚡", "🐺", "🦅", "💀"];
export const PLAYER_COLORS = [
  "#06b6d4",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#a855f7",
  "#ec4899",
];

export const StartScreen = ({
  profile,
  onProfileChange,
  roomCode,
  onRoomCodeChange,
  joinMode = "create",
  onJoinModeChange,
  botCount,
  onBotCountChange,
  maxBots = 5,
  roomFullMessage = "",
  onStart,
  isStarting = false,
  isTouch = false,
}) => {
  const effectiveMaxBots = Math.min(MAX_BOTS, maxBots);
  const decrement = () => onBotCountChange(Math.max(MIN_BOTS, botCount - 1));
  const increment = () =>
    onBotCountChange(Math.min(effectiveMaxBots, botCount + 1));

  const fallbackName = useMemo(() => pickRandomFunnyName(), []);
  const displayName = profile.name.trim() || fallbackName;
  const isJoinMode = joinMode === "join";
  const canSubmit = !isStarting && (!isJoinMode || roomCode.trim().length > 0);

  return (
    <div
      className="scrollable-overlay fixed inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-sm"
      style={{
        paddingTop: "max(0.75rem, env(safe-area-inset-top))",
        paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
        paddingLeft: "max(0.75rem, env(safe-area-inset-left))",
        paddingRight: "max(0.75rem, env(safe-area-inset-right))",
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!canSubmit) return;
          onStart();
        }}
        className="my-auto w-full max-w-sm rounded-2xl border border-white/15 bg-zinc-900/92 p-4 text-white shadow-2xl sm:p-5 [@media(orientation:landscape)_and_(max-height:520px)]:max-w-xl [@media(orientation:landscape)_and_(max-height:520px)]:p-3.5"
      >
        <div className="mb-3 text-center [@media(orientation:landscape)_and_(max-height:520px)]:mb-2">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl [@media(orientation:landscape)_and_(max-height:520px)]:text-xl">
            War Room
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            Configure seu personagem e entre na arena
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 [@media(orientation:landscape)_and_(max-height:520px)]:grid-cols-2 [@media(orientation:landscape)_and_(max-height:520px)]:gap-2.5">
          {/* Profile preview + username */}
          <div className="rounded-xl border border-white/10 bg-zinc-800/70 p-3">
            <div className="mb-2.5 flex items-center gap-2.5">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 bg-zinc-950 text-xl shadow-inner sm:h-12 sm:w-12"
                style={{ borderColor: profile.color }}
              >
                {profile.icon}
              </div>
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="player-name"
                  className="mb-0.5 block text-[11px] font-medium text-zinc-400"
                >
                  Seu nome
                </label>
                <input
                  id="player-name"
                  type="text"
                  maxLength={16}
                  value={profile.name}
                  onChange={(e) =>
                    onProfileChange({ ...profile, name: e.target.value })
                  }
                  placeholder={displayName}
                  disabled={isStarting}
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-2.5 py-1.5 text-sm font-semibold text-white outline-none placeholder:text-zinc-500 focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="mb-2.5">
              <span className="mb-1 block text-[11px] font-medium text-zinc-400">
                Ícone
              </span>
              <div className="grid grid-cols-8 gap-1">
                {AVATAR_ICONS.map((icon) => {
                  const selected = profile.icon === icon;
                  return (
                    <button
                      key={icon}
                      type="button"
                      disabled={isStarting}
                      onClick={() => onProfileChange({ ...profile, icon })}
                      className={`flex h-8 items-center justify-center rounded-lg border text-base transition ${
                        selected
                          ? "scale-105 border-cyan-400 bg-cyan-500/20"
                          : "border-white/10 bg-zinc-900/70 hover:bg-zinc-700/70"
                      }`}
                    >
                      {icon}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-1 block text-[11px] font-medium text-zinc-400">
                Cor
              </span>
              <div className="flex items-center gap-2">
                {PLAYER_COLORS.map((color) => {
                  const selected = profile.color === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      disabled={isStarting}
                      aria-label={`Cor ${color}`}
                      onClick={() => onProfileChange({ ...profile, color })}
                      className={`h-6 w-6 rounded-full border-2 transition ${
                        selected
                          ? "scale-110 border-white shadow-md"
                          : "border-transparent opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: Mode toggle (Nova sala / Entrar em sala) + Start */}
          <div className="flex flex-col justify-between gap-2.5">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-zinc-800/70 p-1">
              <button
                type="button"
                disabled={isStarting}
                onClick={() => onJoinModeChange?.("create")}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  !isJoinMode
                    ? "bg-cyan-500 text-zinc-950 shadow-sm"
                    : "text-zinc-300 hover:bg-white/5"
                }`}
              >
                Nova sala
              </button>
              <button
                type="button"
                disabled={isStarting}
                onClick={() => onJoinModeChange?.("join")}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  isJoinMode
                    ? "bg-cyan-500 text-zinc-950 shadow-sm"
                    : "text-zinc-300 hover:bg-white/5"
                }`}
              >
                Entrar em sala
              </button>
            </div>

            {isJoinMode ? (
              <div className="rounded-xl border border-white/10 bg-zinc-800/70 p-2.5">
                <label
                  htmlFor="room-code"
                  className="mb-1 block text-[11px] font-medium text-zinc-400"
                >
                  Código da sala existente
                </label>
                <input
                  id="room-code"
                  type="text"
                  maxLength={10}
                  value={roomCode}
                  onChange={(e) =>
                    onRoomCodeChange(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                    )
                  }
                  placeholder="Ex: AB3CD"
                  disabled={isStarting}
                  autoFocus={!isTouch}
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-2.5 py-2 font-mono text-sm font-bold uppercase tracking-widest text-cyan-300 outline-none placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-zinc-500 focus:border-cyan-400"
                />
                <p className="mt-1.5 text-[10px] text-zinc-400">
                  Os bots são gerenciados pelo host da sala.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-white/10 bg-zinc-800/70 p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-200">Bots</span>
                  <span className="text-[11px] text-zinc-400">
                    {MIN_BOTS}–{effectiveMaxBots}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={decrement}
                    disabled={isStarting || botCount <= MIN_BOTS}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-700 text-lg font-bold text-white transition hover:bg-zinc-600 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Diminuir bots"
                  >
                    −
                  </button>

                  <span className="flex-1 text-center text-xl font-bold tabular-nums">
                    {botCount}
                  </span>

                  <button
                    type="button"
                    onClick={increment}
                    disabled={isStarting || botCount >= effectiveMaxBots}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-700 text-lg font-bold text-white transition hover:bg-zinc-600 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Aumentar bots"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {roomFullMessage && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-center text-xs font-semibold text-red-200">
                {roomFullMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-extrabold text-zinc-950 transition hover:bg-cyan-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isStarting
                ? isJoinMode
                  ? "Entrando..."
                  : "Criando sala..."
                : isJoinMode
                  ? "Entrar na Sala"
                  : "Iniciar Nova Sala"}
            </button>
          </div>
        </div>

        <p className="mt-2.5 text-center text-[11px] text-zinc-400">
          {isTouch
            ? "Toque em Iniciar para abrir em tela cheia"
            : "WASD / Setas: mover · Espaço: atirar · E: trocar arma"}
        </p>
      </form>
    </div>
  );
};
