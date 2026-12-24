import { useEffect, type RefObject } from "react";

/** Now and then one of the faces on the screen blinks: whichever, and never two at once. */
export function useBlinks(root: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    if (!on) return;
    let timer = 0;
    const wait = () => {
      timer = window.setTimeout(() => {
        const faces = document.hidden ? [] : [...root.current!.querySelectorAll(".face-blink")].filter((face) => face.checkVisibility({ visibilityProperty: true }));
        faces[Math.floor(Math.random() * faces.length)]?.animate({ transform: ["none", "scaleY(0.08)", "none"] }, { duration: 170, easing: "ease-in-out" });
        wait();
      }, 1800 + Math.random() * 3600);
    };
    wait();
    return () => clearTimeout(timer);
  }, [root, on]);
}
