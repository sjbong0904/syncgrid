import { useCallback, useEffect, useRef, useState } from "react";

const IDLE_MS = 1200;

type AutoHideChromeOptions = {
  enabled: boolean;
  canHover: boolean;
  canRevealOnKeyDown?: boolean;
  holds?: boolean;
};

export function useAutoHideChrome<T extends HTMLElement>({
  enabled,
  canHover,
  canRevealOnKeyDown = false,
  holds = false,
}: AutoHideChromeOptions) {
  const rootRef = useRef<T>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const canHide = enabled && !holds;
  const [canHideBefore, setCanHideBefore] = useState(canHide);
  const [isIdle, setIsIdle] = useState(false);

  if (canHide !== canHideBefore) {
    setCanHideBefore(canHide);
    setIsIdle(false);
  }

  const restartTimer = useCallback(() => {
    window.clearTimeout(timerRef.current);
    if (!canHide) return;
    timerRef.current = window.setTimeout(() => {
      const root = rootRef.current;
      // Check the live DOM since bars can slide under a stationary pointer
      // and focused popover items can be removed without a blur event.
      if (root?.matches(":focus-within") || (canHover && root?.matches(":hover"))) return;
      setIsIdle(true);
    }, IDLE_MS);
  }, [canHide, canHover]);

  const reveal = useCallback(() => {
    setIsIdle(false);
    restartTimer();
  }, [restartTimer]);

  useEffect(() => {
    if (!enabled) return;
    restartTimer();
    if (canRevealOnKeyDown) document.addEventListener("keydown", reveal);
    return () => {
      window.clearTimeout(timerRef.current);
      if (canRevealOnKeyDown) document.removeEventListener("keydown", reveal);
    };
  }, [enabled, canRevealOnKeyDown, restartTimer, reveal]);

  const visible = !canHide || !isIdle;
  return {
    visible,
    reveal,
    bind: {
      ref: rootRef,
      onPointerEnter: reveal,
      onPointerLeave: reveal,
      onFocus: reveal,
      onBlur: reveal,
    },
  };
}
