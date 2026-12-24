import { useEffect, useLayoutEffect, useRef } from "react";
import type { ChangeKind } from "./change-kind";
import { stageElementId } from "./reading";

/** The bar beside the stage being read. One element serves every stage, so it can slide between them. */
export function ReadingStrip({ stageId, kind }: { stageId: string; kind: ChangeKind }) {
  const strip = useRef<HTMLDivElement>(null);

  const place = () => {
    const el = strip.current;
    const stage = document.getElementById(stageElementId(stageId));
    if (!el || !stage) return false;
    const top = `${stage.offsetTop}px`;
    const height = `${stage.offsetHeight}px`;
    if (el.style.top === top && el.style.height === height) return false;
    el.style.top = top;
    el.style.height = height;
    return true;
  };

  useLayoutEffect(() => {
    place();
  });

  /** When the layout shifts under it, the strip jumps along with its stage instead of trailing it. */
  useEffect(() => {
    const review = strip.current?.parentElement;
    if (!review) return;
    const observer = new ResizeObserver(() => {
      const el = strip.current;
      if (!el || !place()) return;
      el.style.transition = "none";
      void el.offsetHeight;
      el.style.transition = "";
    });
    observer.observe(review);
    return () => observer.disconnect();
  }, [stageId]);

  return <div ref={strip} className={`strip kind-${kind}`} aria-hidden="true" />;
}
