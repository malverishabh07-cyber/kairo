import { useEffect } from "react";

/**
 * Custom cursor: a glowing accent ring that follows the pointer with spring
 * inertia, plus a small solid orb offset near the ring's edge that lags a touch
 * further behind (two-layer trailing effect). The ring scales and brightens
 * over interactive elements.
 *
 * Hidden entirely on touch devices, and disabled (native cursor restored) when
 * prefers-reduced-motion or the in-app reduce-motion setting is on.
 */
export function CursorRing() {
  useEffect(() => {
    const root = document.documentElement;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cleanup: (() => void) | null = null;

    function start() {
      const ring = document.createElement("div");
      ring.className = "cursor-ring";
      const orb = document.createElement("div");
      orb.className = "cursor-orb";
      const glow = document.createElement("div");
      glow.className = "cursor-glow";
      document.body.append(glow, ring, orb);
      root.classList.add("has-custom-cursor");

      let tx = window.innerWidth / 2;
      let ty = window.innerHeight / 2;
      // spring state for the ring, then the orb trailing it
      let rx = tx;
      let ry = ty;
      let vx = 0;
      let vy = 0;
      let ox = tx;
      let oy = ty;
      let frame = 0;
      let visible = false;

      const STIFFNESS = 0.16;
      const DAMPING = 0.72;

      function tick() {
        vx = (vx + (tx - rx) * STIFFNESS) * DAMPING;
        vy = (vy + (ty - ry) * STIFFNESS) * DAMPING;
        rx += vx;
        ry += vy;
        // orb lags further behind, and sits offset near the ring edge
        ox += (rx - ox) * 0.12;
        oy += (ry - oy) * 0.12;

        ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
        orb.style.transform = `translate3d(${ox + 13}px, ${oy - 11}px, 0) translate(-50%, -50%)`;
        glow.style.transform = `translate3d(${rx - 200}px, ${ry - 200}px, 0)`;
        frame = requestAnimationFrame(tick);
      }

      function onMove(event: PointerEvent) {
        tx = event.clientX;
        ty = event.clientY;
        if (!visible) {
          visible = true;
          ring.style.opacity = "1";
          orb.style.opacity = "1";
          glow.style.opacity = "1";
        }
        const interactive = (event.target as HTMLElement | null)?.closest(
          "a,button,[role='button'],input,select,textarea,[data-cursor='hover']",
        );
        ring.classList.toggle("is-hot", Boolean(interactive));
      }

      function onLeave() {
        visible = false;
        ring.style.opacity = "0";
        orb.style.opacity = "0";
        glow.style.opacity = "0";
      }

      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", onLeave);
      window.addEventListener("blur", onLeave);
      frame = requestAnimationFrame(tick);

      cleanup = () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerleave", onLeave);
        window.removeEventListener("blur", onLeave);
        root.classList.remove("has-custom-cursor");
        ring.remove();
        orb.remove();
        glow.remove();
      };
    }

    function sync() {
      const reduced = media.matches || root.dataset["reducedMotion"] === "true";
      if (reduced) {
        cleanup?.();
        cleanup = null;
      } else if (!cleanup) {
        start();
      }
    }

    sync();
    media.addEventListener("change", sync);
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["data-reduced-motion"] });

    return () => {
      media.removeEventListener("change", sync);
      observer.disconnect();
      cleanup?.();
    };
  }, []);

  return null;
}
