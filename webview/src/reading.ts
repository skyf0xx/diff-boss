import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The document position being read. It slides from the top edge of the viewport to the bottom edge
 * as the page scrolls, so the first and last stages get their turn without padding the page.
 * Undefined when the page is too short to scroll.
 */
export function readingLine(scrollY: number, viewport: number, pageHeight: number): number | undefined {
  const max = pageHeight - viewport;
  if (max <= 1) return undefined;
  const progress = Math.min(1, Math.max(0, scrollY / max));
  return scrollY + progress * viewport;
}

/** The last stage that starts at or above the line, or the first one. */
export function stageAt(line: number, tops: readonly number[]): number | undefined {
  if (tops.length === 0) return undefined;
  const next = tops.findIndex((top) => top > line);
  return next === -1 ? tops.length - 1 : Math.max(0, next - 1);
}

export const stageId = (index: number) => `stage-${index}`;

const FOCUS_SCROLL_MS = 200;
const REVEAL_SCROLL_MS = 1000;

/** Tracks the stage being read: the one scrolled to, or the one last clicked, focused or revealed. */
export function useReadingStage(count: number) {
  const [reading, setReading] = useState<number | undefined>();
  const heldUntil = useRef(0);

  useEffect(() => {
    const follow = () => {
      if (performance.now() < heldUntil.current) return;
      const line = readingLine(window.scrollY, window.innerHeight, document.documentElement.scrollHeight);
      if (line === undefined) return;
      const tops = Array.from({ length: count }, (_, i) => {
        const el = document.getElementById(stageId(i));
        return el ? el.getBoundingClientRect().top + window.scrollY : Infinity;
      });
      setReading(stageAt(line, tops));
    };
    setReading(undefined);
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
    };
  }, [count]);

  /** Focusing an off-screen control scrolls the page; that scroll must not move the highlight. */
  const read = useCallback((index: number) => {
    heldUntil.current = performance.now() + FOCUS_SCROLL_MS;
    setReading(index);
  }, []);

  const reveal = useCallback((index: number) => {
    heldUntil.current = performance.now() + REVEAL_SCROLL_MS;
    setReading(index);
    document.getElementById(stageId(index))?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  return { reading, read, reveal };
}
