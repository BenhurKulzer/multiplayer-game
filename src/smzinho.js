export const SMZINHO_QUOTES = {
  hit: [
    { src: "/audios/smzinho/eu-to-com-medo.mp3", text: "Eu tô com medo!" },
    { src: "/audios/smzinho/nao-negao.mp3", text: "Não negão!" },
    { src: "/audios/smzinho/ai-meu-c.mp3", text: "Cala boca menino!" },
    { src: "/audios/smzinho/estressado.mp3", text: "SMZinho estressado!" },
  ],
  dead: [
    { src: "/audios/smzinho/de-novo-esse-cara.mp3", text: "De novo esse cara!" },
    { src: "/audios/smzinho/ele-me-abandonou.mp3", text: "Ele me abandonou!" },
    { src: "/audios/smzinho/vou-dormir.mp3", text: "Vou dormir..." },
    { src: "/audios/smzinho/deixa-eu-jogar.mp3", text: "Deixa eu jogar também!" },
  ],
  kill: [
    { src: "/audios/smzinho/peguei-o-esquema.mp3", text: "Peguei o esquema!" },
    { src: "/audios/smzinho/o-bicho-e-bom-mesmo.mp3", text: "O bicho é bom mesmo!" },
    { src: "/audios/smzinho/toma-ai-amansa-boi.mp3", text: "Toma aí o amansa boi!" },
    { src: "/audios/smzinho/alguem-vai-se-machucar.mp3", text: "Alguém vai se machucar!" },
    { src: "/audios/smzinho/falta-violencia.mp3", text: "Falta violência!" },
    { src: "/audios/smzinho/vou-le-pegar.mp3", text: "Vou le pegar!" },
  ],
};

const EVENT_CHANCE = {
  hit: 0.35,
  dead: 0.85,
  kill: 0.85,
};

const COOLDOWN_MS = 3200;

let activeAudio = null;
let lastQuoteAt = 0;
let lastSrcByEvent = {};
let quoteSeq = 0;
const quoteAudioCache = new Map();

const getCachedQuoteAudio = (src) => {
  if (typeof Audio === "undefined") return null;
  let audio = quoteAudioCache.get(src);
  if (!audio) {
    audio = new Audio(src);
    audio.preload = "auto";
    quoteAudioCache.set(src, audio);
  }
  return audio;
};

const pickRandomQuote = (event) => {
  const list = SMZINHO_QUOTES[event];
  if (!list || list.length === 0) return null;
  if (list.length === 1) return list[0];

  const prevSrc = lastSrcByEvent[event];
  const candidates = prevSrc ? list.filter((q) => q.src !== prevSrc) : list;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  lastSrcByEvent[event] = chosen.src;
  return chosen;
};

export const triggerSmzinhoQuote = (event, onQuote) => {
  const now = performance.now();
  if (now - lastQuoteAt < COOLDOWN_MS) return null;

  const chance = EVENT_CHANCE[event] ?? 0.5;
  if (Math.random() > chance) return null;

  const quote = pickRandomQuote(event);
  if (!quote) return null;

  lastQuoteAt = now;

  try {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    }
    const audio = getCachedQuoteAudio(quote.src);
    if (audio) {
      audio.volume = 0.65;
      audio.currentTime = 0;
      activeAudio = audio;
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    }
  } catch {
    // ignore autoplay/audio errors
  }

  quoteSeq += 1;
  const payload = { id: quoteSeq, event, text: quote.text };
  onQuote?.(payload);
  return payload;
};
