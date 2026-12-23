import { useEffect, useRef, useState } from "react";

import { getWeaponConfig } from "../gameConfig";

const JOYSTICK_RADIUS = 44;
const JOYSTICK_DEADZONE = 6;
const RING_SIZE = 96;

export const MobileControls = ({ inputRef, nearbyPickup }) => {
  const zoneRef = useRef(null);
  const knobRef = useRef(null);
  const ringRef = useRef(null);
  const movePointerIdRef = useRef(null);
  const firePointerIdRef = useRef(null);
  const originRef = useRef({ x: 0, y: 0 });
  const [isFiring, setIsFiring] = useState(false);
  const [isMoving, setIsMoving] = useState(false);

  const resetRingPosition = () => {
    if (!ringRef.current) return;
    ringRef.current.style.left = "max(1rem, env(safe-area-inset-left))";
    ringRef.current.style.bottom = "max(1rem, env(safe-area-inset-bottom))";
    ringRef.current.style.top = "auto";
  };

  const resetMove = () => {
    movePointerIdRef.current = null;
    if (inputRef?.current) {
      inputRef.current.moving = false;
      inputRef.current.angle = null;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = "translate3d(0px, 0px, 0px)";
    }
    resetRingPosition();
    setIsMoving(false);
  };

  const resetFire = () => {
    firePointerIdRef.current = null;
    if (inputRef?.current) {
      inputRef.current.firing = false;
    }
    setIsFiring(false);
  };

  useEffect(() => {
    const resetAll = () => {
      resetMove();
      resetFire();
    };
    window.addEventListener("blur", resetAll);
    window.addEventListener("orientationchange", resetAll);
    document.addEventListener("visibilitychange", resetAll);
    return () => {
      window.removeEventListener("blur", resetAll);
      window.removeEventListener("orientationchange", resetAll);
      document.removeEventListener("visibilitychange", resetAll);
      resetAll();
    };
  }, []);

  const updateJoystickFromPoint = (clientX, clientY) => {
    const dx = clientX - originRef.current.x;
    const dy = clientY - originRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, JOYSTICK_RADIUS);
    const ratio = dist > 0 ? clamped / dist : 0;
    const visualX = dx * ratio;
    const visualY = dy * ratio;

    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${visualX}px, ${visualY}px, 0px)`;
    }

    if (inputRef?.current) {
      if (dist >= JOYSTICK_DEADZONE) {
        inputRef.current.moving = true;
        // Match keyboard mapping: screen +x => world +x, screen +y => world +z
        inputRef.current.angle = Math.atan2(dx, dy);
      } else {
        inputRef.current.moving = false;
        inputRef.current.angle = null;
      }
    }
  };

  const handleMovePointerDown = (e) => {
    if (movePointerIdRef.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    movePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);

    const half = RING_SIZE / 2;
    const zoneRect = zoneRef.current?.getBoundingClientRect();
    const minX = half + 6;
    const maxX = window.innerWidth * 0.52 - half;
    const minY = (zoneRect?.top ?? 0) + half + 6;
    const maxY = window.innerHeight - half - 6;
    const clampedX = Math.max(minX, Math.min(maxX, e.clientX));
    const clampedY = Math.max(minY, Math.min(maxY, e.clientY));

    originRef.current = { x: clampedX, y: clampedY };
    if (ringRef.current) {
      ringRef.current.style.left = `${clampedX - half}px`;
      ringRef.current.style.top = `${clampedY - half}px`;
      ringRef.current.style.bottom = "auto";
    }
    setIsMoving(true);
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleMovePointerMove = (e) => {
    if (movePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleMovePointerUp = (e) => {
    if (movePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    resetMove();
  };

  const handleFirePointerDown = (e) => {
    if (firePointerIdRef.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    firePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (inputRef?.current) {
      inputRef.current.firing = true;
    }
    setIsFiring(true);
  };

  const handleFirePointerUp = (e) => {
    if (firePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    resetFire();
  };

  const handleSwapPointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (inputRef?.current) {
      inputRef.current.swapRequested = true;
    }
  };

  const pickupLabel = nearbyPickup
    ? getWeaponConfig(nearbyPickup.weapon).label
    : "";

  const preventGesture = (e) => {
    e.preventDefault();
  };

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 select-none"
      onContextMenu={preventGesture}
    >
      {/* Large floating joystick touch zone covering the left side below the top HUD */}
      <div
        ref={zoneRef}
        className="pointer-events-auto fixed bottom-0 left-0 touch-none"
        style={{
          width: "52vw",
          top: "calc(max(0.5rem, env(safe-area-inset-top)) + 4.5rem)",
          touchAction: "none",
          WebkitUserSelect: "none",
        }}
        onPointerDown={handleMovePointerDown}
        onPointerMove={handleMovePointerMove}
        onPointerUp={handleMovePointerUp}
        onPointerCancel={handleMovePointerUp}
        onDoubleClick={preventGesture}
        onContextMenu={preventGesture}
        aria-label="Controle de movimento"
      />

      {/* Minimal visual ring (rests in bottom-left, follows thumb when active) */}
      <div
        ref={ringRef}
        className={`pointer-events-none fixed flex h-24 w-24 items-center justify-center rounded-full border transition-colors ${
          isMoving
            ? "border-cyan-400/70 bg-zinc-900/35"
            : "border-white/25 bg-zinc-900/20"
        } backdrop-blur-[2px]`}
        style={{
          left: "max(1rem, env(safe-area-inset-left))",
          bottom: "max(1rem, env(safe-area-inset-bottom))",
        }}
      >
        <div
          ref={knobRef}
          className={`h-10 w-10 rounded-full border shadow-md transition-colors ${
            isMoving
              ? "border-cyan-200/90 bg-cyan-400/65"
              : "border-white/40 bg-white/30"
          }`}
          style={{ willChange: "transform" }}
        />
      </div>

      {/* Bottom-right action buttons (minimal: Fire + contextual Swap) */}
      <div
        className="pointer-events-none fixed flex flex-col items-end gap-2.5"
        style={{
          right: "max(0.85rem, env(safe-area-inset-right))",
          bottom: "max(0.85rem, env(safe-area-inset-bottom))",
        }}
      >
        {nearbyPickup && (
          <button
            type="button"
            onPointerDown={handleSwapPointerDown}
            onTouchEnd={preventGesture}
            onDoubleClick={preventGesture}
            onContextMenu={preventGesture}
            style={{ touchAction: "none", WebkitUserSelect: "none" }}
            aria-label={`Trocar por ${pickupLabel}`}
            className="pointer-events-auto flex touch-none items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-400/85 px-3 py-1.5 text-[11px] font-extrabold text-zinc-950 shadow-lg backdrop-blur-sm active:scale-95"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="h-3.5 w-3.5 shrink-0"
            >
              <path
                fillRule="evenodd"
                d="M13.2 2.24a.75.75 0 00.04 1.06l2.1 1.95H6.75a.75.75 0 000 1.5h8.59l-2.1 1.95a.75.75 0 101.02 1.1l3.5-3.25a.75.75 0 000-1.1l-3.5-3.25a.75.75 0 00-1.06.04zm-6.4 8a.75.75 0 00-1.06-.04l-3.5 3.25a.75.75 0 000 1.1l3.5 3.25a.75.75 0 101.02-1.1l-2.1-1.95h8.59a.75.75 0 000-1.5H4.66l2.1-1.95a.75.75 0 00.04-1.06z"
                clipRule="evenodd"
              />
            </svg>
            <span className="max-w-[96px] truncate">{pickupLabel}</span>
          </button>
        )}

        <button
          type="button"
          onPointerDown={handleFirePointerDown}
          onPointerUp={handleFirePointerUp}
          onPointerCancel={handleFirePointerUp}
          onTouchEnd={preventGesture}
          onDoubleClick={preventGesture}
          onContextMenu={preventGesture}
          style={{ touchAction: "none", WebkitUserSelect: "none" }}
          aria-label="Atirar"
          className={`pointer-events-auto flex h-[68px] w-[68px] touch-none items-center justify-center rounded-full border-2 shadow-lg backdrop-blur-[2px] transition active:scale-95 ${
            isFiring
              ? "border-red-300/90 bg-red-500/75 text-white"
              : "border-white/35 bg-zinc-900/35 text-white/90"
          }`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="h-7 w-7"
          >
            <circle cx="12" cy="12" r="7" />
            <circle cx="12" cy="12" r="2" fill="currentColor" />
            <path strokeLinecap="round" d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
        </button>
      </div>
    </div>
  );
};
