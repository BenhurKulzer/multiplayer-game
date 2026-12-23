export const isFullscreenActive = () => {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
  );
};

export const isFullscreenSupported = () => {
  if (typeof document === "undefined") return false;
  const el = document.documentElement;
  return Boolean(
    el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen
  );
};

export const enterFullscreen = async () => {
  if (typeof document === "undefined" || isFullscreenActive()) return true;
  const el = document.documentElement;
  const request =
    el.requestFullscreen ||
    el.webkitRequestFullscreen ||
    el.mozRequestFullScreen ||
    el.msRequestFullscreen;

  if (!request) return false;
  try {
    const result = request.call(el, { navigationUI: "hide" });
    if (result && typeof result.then === "function") {
      await result;
    }
    return true;
  } catch {
    // Fallback without options (older Safari/Android WebView)
    try {
      const result = request.call(el);
      if (result && typeof result.then === "function") {
        await result;
      }
      return true;
    } catch {
      return false;
    }
  }
};

export const exitFullscreen = async () => {
  if (typeof document === "undefined" || !isFullscreenActive()) return true;
  const exit =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.mozCancelFullScreen ||
    document.msExitFullscreen;

  if (!exit) return false;
  try {
    const result = exit.call(document);
    if (result && typeof result.then === "function") {
      await result;
    }
    return true;
  } catch {
    return false;
  }
};

export const toggleFullscreen = async () => {
  if (isFullscreenActive()) {
    return exitFullscreen();
  }
  return enterFullscreen();
};

export const isTouchCapableDevice = () => {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(pointer: coarse)").matches ||
    window.matchMedia?.("(hover: none)").matches ||
    "ontouchstart" in window ||
    navigator.maxTouchPoints > 0
  );
};

export const isMobileDevice = () => {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua);
  const coarsePointer = Boolean(window.matchMedia?.("(pointer: coarse)").matches);
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 900;
  return isMobileUA || (coarsePointer && smallScreen);
};
