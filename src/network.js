import { Peer } from "peerjs";

const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 5;
const PEER_ID_PREFIX = "war-room-game-";
const OPEN_TIMEOUT_MS = 8000;

const DEFAULT_ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

const CLIENT_ID_STORAGE_KEY = "war-room-tab-client-id";

export const getTabClientId = () => {
  try {
    let id = sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (!id) {
      id = `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
};

export const generateRoomCode = () => {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code +=
      ROOM_CODE_ALPHABET[
        Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)
      ];
  }
  return code;
};

export const roomCodeToPeerId = (code) =>
  `${PEER_ID_PREFIX}${String(code || "").trim().toUpperCase()}`;

const getPeerOptions = () => {
  const options = {
    debug: 0,
    config: {
      iceServers: DEFAULT_ICE_SERVERS,
    },
  };

  const host = import.meta.env.VITE_PEER_HOST?.trim();
  if (host) {
    options.host = host;
    const port = Number(import.meta.env.VITE_PEER_PORT);
    if (Number.isFinite(port) && port > 0) {
      options.port = port;
    }
    const path = import.meta.env.VITE_PEER_PATH?.trim();
    if (path) {
      options.path = path;
    }
    if (import.meta.env.VITE_PEER_SECURE === "true") {
      options.secure = true;
    } else if (import.meta.env.VITE_PEER_SECURE === "false") {
      options.secure = false;
    }
  }

  return options;
};

const createPeerWithTimeout = (peerId, options, timeoutMs = OPEN_TIMEOUT_MS) =>
  new Promise((resolve, reject) => {
    let settled = false;
    const peer = peerId ? new Peer(peerId, options) : new Peer(options);

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        peer.destroy();
      } catch {
        // ignore cleanup errors
      }
      reject(new Error("WebRTC signaling timeout"));
    }, timeoutMs);

    const cleanup = () => {
      clearTimeout(timer);
      peer.off("open", onOpen);
      peer.off("error", onError);
    };

    const onOpen = (id) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ peer, id });
    };

    const onError = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        peer.destroy();
      } catch {
        // ignore cleanup errors
      }
      reject(err || new Error("PeerJS connection error"));
    };

    peer.on("open", onOpen);
    peer.on("error", onError);
  });

/**
 * Creates a PeerJS WebRTC host room.
 * Hosts listen for incoming guest DataConnections and broadcast snapshots.
 */
export const createHostSession = async ({
  roomCode = generateRoomCode(),
  onGuestJoin,
  onGuestLeave,
  onGuestMessage,
  onError,
} = {}) => {
  const cleanCode = String(roomCode || generateRoomCode())
    .trim()
    .toUpperCase();
  const peerId = roomCodeToPeerId(cleanCode);
  const { peer } = await createPeerWithTimeout(peerId, getPeerOptions());
  const connections = new Map();
  const clientIdToGuestId = new Map();
  let destroyed = false;

  const removeConnection = (guestId) => {
    const conn = connections.get(guestId);
    if (!conn) return;
    connections.delete(guestId);
    for (const [cid, gid] of clientIdToGuestId.entries()) {
      if (gid === guestId) {
        clientIdToGuestId.delete(cid);
      }
    }
    onGuestLeave?.(guestId);
  };

  peer.on("connection", (conn) => {
    if (destroyed) {
      conn.close();
      return;
    }

    const guestId = conn.peer;
    let joined = false;

    conn.on("data", (data) => {
      if (destroyed || !data || typeof data !== "object") return;
      if (!joined && data.type === "hello") {
        joined = true;
        const clientId = typeof data.clientId === "string" ? data.clientId : "";
        if (clientId && clientIdToGuestId.has(clientId)) {
          const prevGuestId = clientIdToGuestId.get(clientId);
          if (prevGuestId && prevGuestId !== guestId) {
            const prevConn = connections.get(prevGuestId);
            removeConnection(prevGuestId);
            try {
              prevConn?.close();
            } catch {
              // ignore close errors
            }
          }
        }
        if (clientId) {
          clientIdToGuestId.set(clientId, guestId);
        }
        connections.set(guestId, conn);
        onGuestJoin?.(guestId, data.profile || {}, conn);
        return;
      }
      if (joined && data.type === "bye") {
        removeConnection(guestId);
        try {
          conn.close();
        } catch {
          // ignore close errors
        }
        return;
      }
      if (joined) {
        onGuestMessage?.(guestId, data);
      }
    });

    conn.on("close", () => {
      if (joined) {
        removeConnection(guestId);
      } else {
        connections.delete(guestId);
      }
    });

    conn.on("error", (err) => {
      console.warn("WebRTC guest connection error:", guestId, err);
      if (joined) {
        removeConnection(guestId);
      } else {
        connections.delete(guestId);
      }
    });
  });

  peer.on("error", (err) => {
    if (destroyed) return;
    console.warn("PeerJS host error:", err);
    onError?.(err);
  });

  const handleHostUnload = () => {
    if (destroyed) return;
    destroyed = true;
    for (const conn of connections.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    try {
      peer.destroy();
    } catch {
      // ignore
    }
  };
  window.addEventListener("beforeunload", handleHostUnload);
  window.addEventListener("pagehide", handleHostUnload);

  return {
    role: "host",
    roomCode: cleanCode,
    peerId,
    sendTo(guestId, payload) {
      const conn = connections.get(guestId);
      if (conn && conn.open) {
        try {
          conn.send(payload);
        } catch {
          // ignore send errors on closing channels
        }
      }
    },
    broadcast(payload) {
      for (const conn of connections.values()) {
        if (conn && conn.open) {
          try {
            conn.send(payload);
          } catch {
            // ignore send errors on closing channels
          }
        }
      }
    },
    kick(guestId, message) {
      const conn = connections.get(guestId);
      if (!conn) return;
      try {
        if (conn.open && message) {
          conn.send({ type: "room-full", message });
        }
      } catch {
        // ignore send errors
      }
      setTimeout(() => {
        try {
          conn.close();
        } catch {
          // ignore close errors
        }
      }, 50);
    },
    destroy() {
      destroyed = true;
      window.removeEventListener("beforeunload", handleHostUnload);
      window.removeEventListener("pagehide", handleHostUnload);
      for (const conn of connections.values()) {
        try {
          conn.close();
        } catch {
          // ignore close errors
        }
      }
      connections.clear();
      try {
        peer.destroy();
      } catch {
        // ignore destroy errors
      }
    },
  };
};

/**
 * Joins an existing PeerJS WebRTC host room as a guest.
 */
export const createGuestSession = async ({
  roomCode,
  profile,
  onPeerReady,
  onSnapshot,
  onWelcome,
  onRoomFull,
  onHostDisconnect,
  onError,
} = {}) => {
  const cleanCode = String(roomCode || "").trim().toUpperCase();
  if (!cleanCode) {
    throw new Error("Missing room code");
  }

  const { peer, id: peerId } = await createPeerWithTimeout(
    undefined,
    getPeerOptions()
  );
  const hostPeerId = roomCodeToPeerId(cleanCode);
  let destroyed = false;
  let roomFullReceived = false;

  const conn = await new Promise((resolve, reject) => {
    let settled = false;
    const dataConn = peer.connect(hostPeerId, {
      label: "war-room-data",
      reliable: true,
    });

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        dataConn.close();
      } catch {
        // ignore
      }
      try {
        peer.destroy();
      } catch {
        // ignore
      }
      reject(new Error("Host connection timeout"));
    }, OPEN_TIMEOUT_MS);

    const onOpen = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(dataConn);
    };

    const onConnError = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        peer.destroy();
      } catch {
        // ignore
      }
      reject(err || new Error("Failed to connect to host"));
    };

    const onPeerError = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        peer.destroy();
      } catch {
        // ignore
      }
      reject(err || new Error("Peer error while joining room"));
    };

    dataConn.on("open", onOpen);
    dataConn.on("error", onConnError);
    peer.once("error", onPeerError);
  });

  conn.on("data", (data) => {
    if (destroyed || !data || typeof data !== "object") return;
    if (data.type === "welcome") {
      onWelcome?.(data);
    } else if (data.type === "snapshot") {
      onSnapshot?.(data);
    } else if (data.type === "room-full") {
      roomFullReceived = true;
      onRoomFull?.(
        data.message || "Sala cheia! Todos os slots estão ocupados por jogadores."
      );
    }
  });

  conn.on("close", () => {
    if (destroyed || roomFullReceived) return;
    onHostDisconnect?.();
  });

  conn.on("error", (err) => {
    if (destroyed) return;
    console.warn("WebRTC host channel error:", err);
    onError?.(err);
  });

  peer.on("error", (err) => {
    if (destroyed) return;
    console.warn("PeerJS guest error:", err);
    onError?.(err);
  });

  onPeerReady?.(peerId);
  conn.send({ type: "hello", profile, clientId: getTabClientId() });

  const handlePageUnload = () => {
    if (destroyed) return;
    try {
      if (conn.open) {
        conn.send({ type: "bye" });
      }
    } catch {
      // ignore unload send errors
    }
    try {
      conn.close();
    } catch {
      // ignore
    }
    try {
      peer.destroy();
    } catch {
      // ignore
    }
  };
  window.addEventListener("beforeunload", handlePageUnload);
  window.addEventListener("pagehide", handlePageUnload);

  return {
    role: "guest",
    roomCode: cleanCode,
    peerId,
    sendInput(input) {
      if (destroyed || !conn.open) return false;
      try {
        conn.send({ type: "input", input });
        return true;
      } catch {
        // ignore send errors
        return false;
      }
    },
    destroy() {
      destroyed = true;
      window.removeEventListener("beforeunload", handlePageUnload);
      window.removeEventListener("pagehide", handlePageUnload);
      try {
        if (conn.open) {
          conn.send({ type: "bye" });
        }
      } catch {
        // ignore send errors
      }
      try {
        conn.close();
      } catch {
        // ignore close errors
      }
      try {
        peer.destroy();
      } catch {
        // ignore destroy errors
      }
    },
  };
};
