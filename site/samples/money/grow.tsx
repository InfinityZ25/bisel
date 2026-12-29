import { createSpring, type LiveSpring, prefersReducedMotion, still } from "@bisel/react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";


export type Home = { box: DOMRect; /** It becomes the button again, or it lands on something that's already there. */ kind: "button" | "place" };
type GrowProps = {
  open: boolean;
  onClose: () => void;
  /** Read out as its name. */
  label: string;
  /** What it grows out of, and what it goes back to. Asked again each time. */
  home: () => Home | null;
  /** The face of the button, which it keeps for a moment at either end. */
  face: ReactNode;
  /** Once it's gone. */
  onGone: () => void;
  children: ReactNode;
};

const WIDTH = 416;
const EDGE = 12;
const sides = ["x", "y", "width", "height", "radius", "grown"] as const;
type Side = (typeof sides)[number];
type Box = Record<Exclude<Side, "grown">, number>;
const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A button that becomes a surface. Its box goes from the button's to its own on
 * springs, so it can be turned round half-way, and grows again when what it
 * holds does. On a phone it fills the screen. As it leaves, the page can
 * already be used.
 */
export function Grow({ open, onClose, label, home, face, onGone, children }: GrowProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const springs = useRef<Record<Side, LiveSpring> | null>(null);
  const latest = useRef({ open, home, onGone });
  useBrowserLayout(() => {
    latest.current = { open, home, onGone };
  });
  const corner = useRef<DOMRect | null>(null);
  const [there, setThere] = useState(open);
  if (open && !there) setThere(true);
  // What it held stays while it goes.
  const [held, setHeld] = useState(children);
  if (open && held !== children) setHeld(children);

  const draw = () => {
    const live = springs.current;
    const element = shell.current;
    if (!live || !element) return;
    element.style.translate = `${live.x.value}px ${live.y.value}px`;
    element.style.width = `${Math.max(0, live.width.value)}px`;
    element.style.height = `${Math.max(0, live.height.value)}px`;
    element.style.borderRadius = `${Math.max(0, live.radius.value)}px`;
    dialog.current!.style.setProperty("--grown", Math.max(0, Math.min(1, live.grown.value)).toFixed(3));
    if (!latest.current.open && live.grown.value === 0 && sides.every((side) => live[side].value === live[side].target)) {
      setThere(false);
      latest.current.onGone();
    }
  };
  /** Where it lives while it's open: hung from the button's corner, or the whole screen. */
  const own = (): Box => {
    if (innerWidth < 640) return { x: 0, y: 0, width: innerWidth, height: innerHeight, radius: 0 };
    const height = Math.min(body.current!.offsetHeight, innerHeight - EDGE * 2);
    const home = latest.current.home();
    if (home?.kind === "button") corner.current = home.box;
    const box = corner.current;
    const x = box ? box.right - WIDTH : (innerWidth - WIDTH) / 2;
    const y = box ? box.top : (innerHeight - height) / 2;
    return { x: Math.max(EDGE, Math.min(x, innerWidth - WIDTH - EDGE)), y: Math.max(EDGE, Math.min(y, innerHeight - height - EDGE)), width: WIDTH, height, radius: 20 };
  };
  const send = (box: Box, grown: number, how: "jump" | number) => {
    const live = springs.current!;
    const goal = { ...box, grown };
    for (const side of sides) {
      if (how === "jump") live[side].jump(goal[side]);
      else live[side].to(goal[side], { response: how });
    }
  };
  const boxOf = ({ box, kind }: Home): Box => ({ x: box.x, y: box.y, width: box.width, height: box.height, radius: kind === "button" ? box.height / 2 : 14 });

  useBrowserLayout(() => {
    const element = dialog.current;
    if (!there || !element) return;
    if (!springs.current) {
      const made = {} as Record<Side, LiveSpring>;
      for (const side of sides) made[side] = createSpring(0, draw, side === "grown" ? 0.002 : 0.3);
      springs.current = made;
    }
    if (open) {
      const from = latest.current.home();
      const fresh = !element.hasAttribute("data-there");
      if (!element.open) element.showModal();
      element.setAttribute("data-there", "");
      element.setAttribute("data-home", "button");
      const field = matchMedia("(pointer: fine)").matches ? element.querySelector<HTMLElement>("[data-autofocus]") : null;
      (field ?? element).focus({ preventScroll: true });
      if (still() || !from) {
        send(own(), 1, "jump");
        if (prefersReducedMotion()) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
        return;
      }
      if (fresh) send(boxOf(from), 0, "jump");
      send(own(), 1, 0.38);
    } else {
      const to = latest.current.home();
      if (element.open) element.close();
      element.setAttribute("data-home", to?.kind ?? "place");
      if (still() || !to) send(to ? boxOf(to) : own(), 0, "jump");
      else send(boxOf(to), 0, to.kind === "button" ? 0.3 : 0.36);
    }
  }, [open, there]);

  // It holds something else, or the window changed: its box follows.
  useEffect(() => {
    if (!there) return;
    let first = true;
    const fit = () => latest.current.open && send(own(), 1, still() || first || innerWidth < 640 ? "jump" : 0.34);
    const observer = new ResizeObserver(() => {
      if (!first) fit();
      first = false;
    });
    observer.observe(body.current!);
    addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      removeEventListener("resize", fit);
    };
  }, [there]);
  useEffect(() => () => {
    if (springs.current) for (const side of sides) springs.current[side].stop();
    springs.current = null;
  }, []);

  if (!there) return null;
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      tabIndex={-1}
      inert={!open}
      className="tern-grow"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => event.target === event.currentTarget && latest.current.open && onClose()}
    >
      <div aria-hidden className="tern-scrim" onPointerDown={onClose} />
      <div ref={shell} className="tern-shell floating-surface">
        <div ref={body} className="tern-shell-body">{open ? children : held}</div>
        <div aria-hidden className="tern-shell-face raised-fill">{face}</div>
      </div>
    </dialog>
  );
}
