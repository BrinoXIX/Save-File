import { useRef, type TouchEvent } from "react";

// Let vertical scrolling, pinch gestures and native controls keep their usual behavior.
export function useSwipe(onStep: (direction: 1 | -1) => void) {
  const start = useRef<Pick<Touch, "clientX" | "clientY"> | null>(null);
  return {
    onTouchStart(e: TouchEvent) {
      start.current =
        e.touches.length === 1 &&
        !(e.target as Element).closest("input,select,button,a,video,[inert]")
          ? e.touches[0]
          : null;
    },
    onTouchCancel() {
      start.current = null;
    },
    onTouchEnd(e: TouchEvent) {
      const first = start.current,
        last = e.changedTouches[0];
      start.current = null;
      if (!first || !last || e.touches.length) return;
      const x = last.clientX - first.clientX,
        y = last.clientY - first.clientY;
      if (Math.abs(x) > 60 && Math.abs(x) > 1.7 * Math.abs(y))
        onStep(x < 0 ? 1 : -1);
    },
  };
}
