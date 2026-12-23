export const getColorString = (color, fallback = "#ffffff") => {
  if (!color) return fallback;
  if (typeof color === "string") return color;
  if (typeof color === "object" && typeof color.hexString === "string") {
    return color.hexString;
  }
  return fallback;
};

export const isBotPlayer = (state) => {
  if (!state) return false;
  if (typeof state.isBot === "function") {
    return !!state.isBot();
  }
  return !!state.isBot;
};

export const getProfileInfo = (state) => {
  if (!state) {
    return { name: "Player", color: "#ffffff", photo: "", icon: "" };
  }

  const customProfile =
    state.getState?.("customProfile") || state.state?.customProfile;
  if (customProfile) {
    return {
      name: customProfile.name || "Jogador",
      color: getColorString(customProfile.color, "#06b6d4"),
      photo: customProfile.photo || "",
      icon: customProfile.icon || "",
    };
  }

  let profile = null;
  if (typeof state.getProfile === "function") {
    try {
      profile = state.getProfile();
    } catch {
      profile = null;
    }
  }
  if (!profile) {
    profile = state.getState?.("profile") || state.state?.profile || {};
  }

  return {
    name: profile?.name || (isBotPlayer(state) ? state.id : "Jogador"),
    color: getColorString(profile?.color, "#38bdf8"),
    photo: profile?.photo || "",
    icon: profile?.icon || "",
  };
};

export const getStat = (state, key, fallback = 0) => {
  if (!state) return fallback;
  const fromGetter =
    typeof state.getState === "function" ? state.getState(key) : undefined;
  if (fromGetter !== undefined && fromGetter !== null) return fromGetter;
  const fromObj = state.state?.[key];
  if (fromObj !== undefined && fromObj !== null) return fromObj;
  return fallback;
};

const AUDIO_POOL_SIZE = 4;
const AUDIO_MIN_INTERVAL_MS = {
  "/audios/rifle.mp3": 110,
  "/audios/hurt.mp3": 120,
  "/audios/dead.mp3": 180,
  "/audios/watergun/chaves-nem-doeu.mp3": 1800,
  "/audios/watergun/ali-vem-agua.mp3": 1500,
};

const audioPools = new Map();
const lastPlayedAt = new Map();

const getPooledAudio = (src) => {
  if (typeof Audio === "undefined") return null;
  let pool = audioPools.get(src);
  if (!pool) {
    pool = {
      cursor: 0,
      items: Array.from({ length: AUDIO_POOL_SIZE }, () => {
        const audio = new Audio(src);
        audio.preload = "auto";
        return audio;
      }),
    };
    audioPools.set(src, pool);
  }
  const item = pool.items[pool.cursor];
  pool.cursor = (pool.cursor + 1) % pool.items.length;
  return item;
};

export const playSound = (src, volume = 0.5) => {
  const now = performance.now();
  const minInterval = AUDIO_MIN_INTERVAL_MS[src] ?? 80;
  const prev = lastPlayedAt.get(src) ?? 0;
  if (now - prev < minInterval) return;
  lastPlayedAt.set(src, now);

  try {
    const audio = getPooledAudio(src);
    if (!audio) return;
    audio.volume = volume;
    audio.currentTime = 0;
    const promise = audio.play();
    if (promise && typeof promise.catch === "function") {
      promise.catch(() => {});
    }
  } catch {
    // Ignore audio playback errors (e.g. autoplay restrictions)
  }
};
