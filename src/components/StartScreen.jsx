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
  botCount,
  onBotCountChange,
  maxBots = 5,
  roomFullMessage = "",
  onStart,
  isStarting = false,
}) => {
  const effectiveMaxBots = Math.min(MAX_BOTS, maxBots);
  const decrement = () => onBotCountChange(Math.max(MIN_BOTS, botCount - 1));
  const increment = () =>
    onBotCountChange(Math.min(effectiveMaxBots, botCount + 1));

  const displayName = profile.name.trim() || "Jogador";

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onStart();
        }}
        className="w-full max-w-sm rounded-2xl border border-white/15 bg-zinc-900/92 p-6 text-white shadow-2xl"
      >
        <div className="mb-5 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">War Room</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Escolha seu nome, ícone e bots para entrar na arena
          </p>
        </div>

        {/* Profile preview + username */}
        <div className="mb-4 rounded-xl border border-white/10 bg-zinc-800/70 p-4">
          <div className="mb-3 flex items-center gap-3">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-3 bg-zinc-950 text-2xl shadow-inner"
              style={{ borderColor: profile.color }}
            >
              {profile.icon}
            </div>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="player-name"
                className="mb-1 block text-xs font-medium text-zinc-400"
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
                className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-sm font-semibold text-white outline-none placeholder:text-zinc-500 focus:border-cyan-400"
              />
            </div>
          </div>

          <div className="mb-3">
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
              Ícone
            </span>
            <div className="grid grid-cols-8 gap-1.5">
              {AVATAR_ICONS.map((icon) => {
                const selected = profile.icon === icon;
                return (
                  <button
                    key={icon}
                    type="button"
                    disabled={isStarting}
                    onClick={() => onProfileChange({ ...profile, icon })}
                    className={`flex h-9 items-center justify-center rounded-lg border text-lg transition ${
                      selected
                        ? "border-cyan-400 bg-cyan-500/20 scale-105"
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
            <span className="mb-1.5 block text-xs font-medium text-zinc-400">
              Cor do personagem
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
                    className={`h-7 w-7 rounded-full border-2 transition ${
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

        {/* Room code (optional) */}
        <div className="mb-4 rounded-xl border border-white/10 bg-zinc-800/70 p-3">
          <label
            htmlFor="room-code"
            className="mb-1 block text-xs font-medium text-zinc-400"
          >
            Código da sala (opcional para entrar com amigos)
          </label>
          <input
            id="room-code"
            type="text"
            maxLength={10}
            value={roomCode}
            onChange={(e) =>
              onRoomCodeChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
            }
            placeholder="Deixe vazio para criar nova sala"
            disabled={isStarting}
            className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-1.5 text-sm font-mono font-bold tracking-widest text-cyan-300 uppercase outline-none placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-zinc-500 focus:border-cyan-400"
          />
        </div>

        {/* Bot count */}
        <div className="mb-4 rounded-xl border border-white/10 bg-zinc-800/70 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-zinc-200">
              Quantidade de bots
            </span>
            <span className="text-xs text-zinc-400">
              {MIN_BOTS}–{effectiveMaxBots}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={decrement}
              disabled={isStarting || botCount <= MIN_BOTS}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-700 text-xl font-bold text-white transition hover:bg-zinc-600 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Diminuir bots"
            >
              −
            </button>

            <div className="flex flex-1 flex-col items-center">
              <span className="text-2xl font-bold tabular-nums">{botCount}</span>
              <span className="text-xs text-zinc-400">
                {botCount === 1 ? "bot" : "bots"}
              </span>
            </div>

            <button
              type="button"
              onClick={increment}
              disabled={isStarting || botCount >= effectiveMaxBots}
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-700 text-xl font-bold text-white transition hover:bg-zinc-600 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Aumentar bots"
            >
              +
            </button>
          </div>
        </div>

        {roomFullMessage && (
          <div className="mb-3 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-2 text-center text-xs font-semibold text-red-200">
            {roomFullMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isStarting}
          className="w-full rounded-xl bg-cyan-500 py-3 text-base font-bold text-zinc-950 transition hover:bg-cyan-400 active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
        >
          {isStarting ? "Iniciando..." : "Iniciar Partida"}
        </button>

        <p className="mt-3 text-center text-xs text-zinc-400">
          WASD / Setas: mover · Espaço: atirar
        </p>
      </form>
    </div>
  );
};
