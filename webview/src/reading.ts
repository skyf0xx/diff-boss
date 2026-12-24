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

/** The scroll position that puts the reading line on `top`. */
export function scrollFor(top: number, viewport: number, pageHeight: number): number {
  return (top * Math.max(0, pageHeight - viewport)) / pageHeight;
}

/** The last stage that starts at or above the line, or the first one. */
export function stageAt(line: number, tops: readonly number[]): number | undefined {
  if (tops.length === 0) return undefined;
  const next = tops.findIndex((top) => top > line);
  return next === -1 ? tops.length - 1 : Math.max(0, next - 1);
}

/** The stage to read once `gone` leaves the list: the one that takes its place, or the last. */
export function successor(gone: string, before: readonly string[], after: readonly string[]): string | undefined {
  const at = before.indexOf(gone);
  return at === -1 ? undefined : after[Math.min(at, after.length - 1)];
}

export const stageElementId = (id: string) => `stage-${id}`;
export const hunkElementId = (id: string) => `hunk-${id}`;

const LAYOUT_SCROLL_MS = 200;
const GO_SCROLL_MS = 1000;

/** Tracks which open stage is being read: the one scrolled to, or the one last clicked or focused. */
export function useReadingStage(open: readonly string[]) {
  const [reading, setReading] = useState<string | undefined>();
  const heldUntil = useRef(0);
  const latest = useRef({ reading, open });
  const key = open.join(" ");

  /** Focus and layout changes scroll the page too; those scrolls must not move the highlight. */
  const read = useCallback((id: string) => {
    heldUntil.current = performance.now() + LAYOUT_SCROLL_MS;
    setReading(id);
  }, []);

  useEffect(() => {
    const follow = () => {
      if (performance.now() < heldUntil.current) return;
      const line = readingLine(window.scrollY, window.innerHeight, document.documentElement.scrollHeight);
      if (line === undefined) return;
      const tops = open.map((id) => {
        const el = document.getElementById(stageElementId(id));
        return el ? el.getBoundingClientRect().top + window.scrollY : Infinity;
      });
      const at = stageAt(line, tops);
      setReading(at === undefined ? undefined : open[at]);
    };

    const before = latest.current;
    if (before.reading === undefined || !open.includes(before.reading)) {
      const next = before.reading && successor(before.reading, before.open, open);
      if (next) read(next);
      else {
        setReading(undefined);
        follow();
      }
    }
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
    };
    // `key` stands for `open`, which is a new array on every render.
  }, [key, read]);

  useEffect(() => {
    latest.current = { reading, open };
  });

  /** Scrolls to a hunk, or to the folded line of a committed stage. */
  const go = useCallback((stageId: string, hunkId: string) => {
    const hunk = document.getElementById(hunkElementId(hunkId));
    const el = hunk ?? document.getElementById(stageElementId(stageId));
    if (!el) return;
    if (hunk) {
      heldUntil.current = performance.now() + GO_SCROLL_MS;
      setReading(stageId);
    }
    const top = el.getBoundingClientRect().top + window.scrollY;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: scrollFor(top, window.innerHeight, document.documentElement.scrollHeight),
      behavior: still ? "auto" : "smooth",
    });
  }, []);

  return { reading, read, go };
}
