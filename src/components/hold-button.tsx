"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode, type SyntheticEvent } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both, isOff } from "../lib/events.js";
import { Check } from "../lib/icons.js";
import { useMergedRefs } from "../lib/refs.js";

import { buttonClass, dressed, type ButtonSize } from "./button.js";
import { Face, iconSide } from "./face.js";
import { useWords } from "./provider.js";

export type HoldButtonProps = Omit<ComponentProps<"button">, "type" | "onClick"> & {
  /** Once, when it has been held all the way. */
  onHold: () => void;
  /** What holding it does: something to be proud of, or something that can't be undone. */
  tone?: "primary" | "danger";
  size?: ButtonSize;
  icon?: ReactNode;
  /** How long it has to be held, in milliseconds. */
  duration?: number;
  /** What it says for a moment once it's done: "Deleted". Left out, "Done". */
  done?: ReactNode;
};

/* The sweep, as how much of the far side is still uncovered. A little past both ends, so the edge of the fill is whole when it's full and gone when it's empty, however narrow the button. */
const EMPTY = 100;
const FULL = 0;
const cut = (uncovered: number, mirrored: boolean) => {
  const far = `calc(${uncovered}% + ${uncovered * 0.07 - 3}px)`;
  return mirrored ? `inset(-3px -3px -3px ${far})` : `inset(-3px ${far} -3px -3px)`;
};

const filled = {
  primary: "raised-fill text-on-accent hover:bg-accent active:bg-accent",
  danger: "raised-fill text-on-accent [--raised-edge:color-mix(in_oklab,var(--bisel-bad-fill)_72%,black)] [--raised-fill:var(--bisel-bad-fill)] hover:bg-bad-fill active:bg-bad-fill",
};

const holdButtonWords = { holdHow: say.holdHow, pressAgain: say.pressAgain, stepDone: say.stepDone };

/**
 * A button that has to be held, for what shouldn't happen by accident. It fills
 * while it's held; let go early and it runs back. It asks nothing afterwards,
 * so it says what it did for a moment. Say in its words that it's held.
 */
export function HoldButton({ onHold, tone = "danger", size = "md", icon, duration = 1200, done, disabled, className, children, ref, ...props }: HoldButtonProps) {
  const t = useWords(holdButtonWords);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const light = useRef<HTMLSpanElement>(null);
  /** The fill, and the light it gives. */
  const motion = useRef<Animation[]>([]);
  const holding = useRef(false);
  /** Held by a pointer, which lets go of it itself. */
  const pressed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [state, setState] = useState<"ready" | "asked" | "done">("ready");
  const closed = useRef(false);
  /** Turned off by what it did, it keeps the focus until that goes elsewhere by itself. */
  const [kept, setKept] = useState(false);

  useEffect(() => () => {
    clearTimeout(timer.current);
    motion.current.forEach((each) => each.cancel());
  }, []);

  /** Goes to a new place from the one it's drawn at, whatever it was doing. */
  const sweep = (to: number, time: (left: number) => number, easing: string) => {
    const element = fill.current!;
    const drawn = getComputedStyle(element);
    const from = Number(/(-?[\d.]+)%/.exec(drawn.clipPath)?.[1] ?? EMPTY);
    const mirrored = drawn.direction === "rtl";
    const timing: KeyframeAnimationOptions = { duration: time((from - FULL) / (EMPTY - FULL)), easing, fill: "forwards" };
    const next = element.animate({ clipPath: [cut(from, mirrored), cut(to, mirrored)] }, timing);
    const shines = light.current!.animate({ opacity: [1 - from / EMPTY, 1 - to / EMPTY] }, timing);
    motion.current.forEach((each) => each.cancel());
    motion.current = [next, shines];
    return next.finished;
  };
  const back = () => void sweep(EMPTY, () => 260, "cubic-bezier(0.23, 1, 0.32, 1)").catch(() => {});

  const finish = () => {
    holding.current = false;
    closed.current = true;
    clearTimeout(timer.current);
    setState("done");
    setKept(button.current === document.activeElement);
    onHold();
    timer.current = setTimeout(() => {
      setState("ready");
      const fades = [fill.current, light.current].flatMap((element) => element?.animate({ opacity: [1, 0] }, { duration: 200, easing: "ease-out", fill: "forwards" }) ?? []);
      fades[0]?.finished.then(() => {
        for (const each of [...motion.current, ...fades]) each.cancel();
        motion.current = [];
        closed.current = false;
      }, () => {});
    }, 1600);
  };
  const hold = () => {
    if (closed.current || holding.current || disabled || isOff(button.current)) return;
    clearTimeout(timer.current);
    setState("ready");
    holding.current = true;
    sweep(FULL, (left) => duration * left, "linear").then(() => holding.current && finish(), () => {});
  };
  const letGo = () => {
    if (!holding.current) return;
    holding.current = false;
    back();
  };
  /** The page's handler, and then it lets go whatever that says. */
  const lets = <E extends SyntheticEvent>(theirs: ((event: E) => void) | undefined) => (event: E) => {
    theirs?.(event);
    letGo();
  };
  /** A screen reader or a switch can press but not hold, so for them it's pressed twice. */
  const press = () => {
    if (closed.current || disabled || isOff(button.current)) return;
    if (state === "asked") return void sweep(FULL, () => 200, "ease-out").then(finish, () => {});
    setState("asked");
    void sweep(50, () => 200, "ease-out").catch(() => {});
    timer.current = setTimeout(() => {
      setState("ready");
      back();
    }, 5000);
  };

  const finished = state === "done";
  const off = disabled && !finished;
  const face = <Face size={size} icon={finished ? <Check aria-hidden /> : icon}>{finished ? (done ?? t.stepDone) : children}</Face>;
  return (
    <>
      <button
        ref={useMergedRefs(button, ref)}
        type="button"
        {...props}
        aria-describedby={[props["aria-describedby"], `${id}-how`].filter(Boolean).join(" ")}
        // Nothing to press until it's ready again.
        aria-disabled={finished || off || undefined}
        // Turned off by what it did, it finishes saying so first.
        disabled={off && !kept}
        onPointerDown={both(props.onPointerDown, (event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          pressed.current = true;
          hold();
        })}
        onPointerMove={both(props.onPointerMove, (event) => {
          if (!holding.current) return;
          const box = event.currentTarget.getBoundingClientRect();
          // Taking the finger away is changing one's mind.
          if (event.clientX < box.left - 16 || event.clientX > box.right + 16 || event.clientY < box.top - 16 || event.clientY > box.bottom + 16) letGo();
        })}
        onPointerUp={lets(props.onPointerUp)}
        onPointerCancel={lets(props.onPointerCancel)}
        onLostPointerCapture={(event) => {
          pressed.current = false;
          lets(props.onLostPointerCapture)(event);
        }}
        onContextMenu={both(props.onContextMenu, (event) => holding.current && event.preventDefault())}
        onKeyDown={both(props.onKeyDown, (event) => {
          if (event.key === "Escape") return letGo();
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) hold();
        })}
        onKeyUp={(event) => {
          props.onKeyUp?.(event);
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          letGo();
        }}
        onBlur={(event) => {
          props.onBlur?.(event);
          setKept(false);
          // Safari takes the focus from a button as it's pressed.
          if (!pressed.current) letGo();
        }}
        onClick={(event) => event.detail === 0 && press()}
        className={cn(finished ? dressed(filled[tone], size) : buttonClass(tone === "danger" ? tone : "secondary", size), Boolean(icon || finished) && iconSide[size], off && "opacity-50", finished && "over:aria-disabled:cursor-default", className)}
      >
        {face}
        {/* Once it's done the button is lit itself. */}
        <span ref={light} aria-hidden className={cn("bisel-hold-light", tone === "danger" && "[--raised-fill:var(--bisel-bad-fill)]", finished && "invisible")} />
        <span ref={fill} aria-hidden className={cn("bisel-hold-fill", filled[tone])}>{face}</span>
        <span id={`${id}-how`} hidden>{t.holdHow}</span>
      </button>
      <span role="status" className="sr-only">{finished ? (done ?? t.stepDone) : state === "asked" ? t.pressAgain : ""}</span>
    </>
  );
}
