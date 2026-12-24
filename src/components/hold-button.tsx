"use client";

import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { mergeRefs } from "../lib/refs.js";

import { buttonClass, type ButtonSize } from "./button.js";
import { Face, iconSide } from "./face.js";
import { useBisel } from "./provider.js";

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

/* The sweep, as how much of the far side is still uncovered. A little past both ends, so the edge of the fill is whole when it's full and gone when it's empty. */
const EMPTY = 102;
const FULL = -4;
const cut = (uncovered: number, mirrored: boolean) => (mirrored ? `inset(-3px -3px -3px ${uncovered}%)` : `inset(-3px ${uncovered}% -3px -3px)`);

const filled = {
  primary: "raised-fill text-on-accent hover:bg-accent active:bg-accent",
  danger: "raised-fill text-on-accent [--raised-edge:color-mix(in_oklab,var(--bisel-bad-fill)_72%,black)] [--raised-fill:var(--bisel-bad-fill)] hover:bg-bad-fill active:bg-bad-fill",
};

/**
 * A button that has to be held, for what shouldn't happen by accident. It fills
 * while it's held; let go early and it runs back. It asks nothing afterwards,
 * so it says what it did for a moment. Say in its words that it's held.
 */
export function HoldButton({ onHold, tone = "danger", size = "md", icon, duration = 1200, done, disabled, className, children, ref, ...props }: HoldButtonProps) {
  const { t } = useBisel();
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const motion = useRef<Animation | null>(null);
  const holding = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [state, setState] = useState<"ready" | "asked" | "done">("ready");
  const closed = useRef(false);

  useEffect(() => () => {
    clearTimeout(timer.current);
    motion.current?.cancel();
  }, []);

  /** Goes to a new place from the one it's drawn at, whatever it was doing. */
  const sweep = (to: number, time: (left: number) => number, easing: string) => {
    const element = fill.current!;
    const drawn = getComputedStyle(element);
    const from = Number(/(-?[\d.]+)%/.exec(drawn.clipPath)?.[1] ?? EMPTY);
    const mirrored = drawn.direction === "rtl";
    const next = element.animate({ clipPath: [cut(from, mirrored), cut(to, mirrored)] }, { duration: time((from - FULL) / (EMPTY - FULL)), easing, fill: "forwards" });
    motion.current?.cancel();
    motion.current = next;
    return next.finished;
  };
  const back = () => void sweep(EMPTY, () => 260, "cubic-bezier(0.23, 1, 0.32, 1)").catch(() => {});

  const finish = () => {
    holding.current = false;
    closed.current = true;
    clearTimeout(timer.current);
    setState("done");
    onHold();
    timer.current = setTimeout(() => {
      setState("ready");
      const element = fill.current;
      const fade = element?.animate({ opacity: [1, 0] }, { duration: 200, easing: "ease-out", fill: "forwards" });
      fade?.finished.then(() => {
        motion.current?.cancel();
        motion.current = null;
        fade.cancel();
        closed.current = false;
      }, () => {});
    }, 1600);
  };
  const hold = () => {
    if (closed.current || holding.current || disabled) return;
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
  /** A screen reader or a switch can press but not hold, so for them it's pressed twice. */
  const press = () => {
    if (closed.current || disabled) return;
    if (state === "asked") return void sweep(FULL, () => 200, "ease-out").then(finish, () => {});
    setState("asked");
    void sweep(50, () => 200, "ease-out").catch(() => {});
    timer.current = setTimeout(() => {
      setState("ready");
      back();
    }, 5000);
  };

  const finished = state === "done";
  const face = <Face size={size} icon={finished ? <Check aria-hidden /> : icon}>{finished ? (done ?? t.stepDone) : children}</Face>;
  return (
    <>
      <button
        ref={mergeRefs(button, ref)}
        type="button"
        aria-describedby={`${id}-how`}
        // Nothing to press until it's ready again.
        aria-disabled={finished || undefined}
        {...props}
        // Turned off by what it did, it finishes saying so first.
        disabled={disabled && !finished}
        onPointerDown={(event) => {
          props.onPointerDown?.(event);
          if (event.button !== 0 || event.defaultPrevented) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          hold();
        }}
        onPointerMove={(event) => {
          props.onPointerMove?.(event);
          if (!holding.current) return;
          const box = event.currentTarget.getBoundingClientRect();
          // Taking the finger away is changing one's mind.
          if (event.clientX < box.left - 16 || event.clientX > box.right + 16 || event.clientY < box.top - 16 || event.clientY > box.bottom + 16) letGo();
        }}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        onLostPointerCapture={letGo}
        onContextMenu={(event) => holding.current && event.preventDefault()}
        onKeyDown={(event) => {
          props.onKeyDown?.(event);
          if (event.key === "Escape") return letGo();
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) hold();
        }}
        onKeyUp={(event) => {
          props.onKeyUp?.(event);
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          letGo();
        }}
        onBlur={(event) => {
          props.onBlur?.(event);
          letGo();
        }}
        onClick={(event) => event.detail === 0 && press()}
        className={cn(buttonClass(tone === "danger" ? "danger" : "secondary", size, icon || finished ? iconSide[size] : undefined), "aria-disabled:cursor-default", finished && filled[tone], className)}
      >
        {face}
        <span ref={fill} aria-hidden className={cn("bisel-hold-fill", filled[tone])}>{face}</span>
        <span id={`${id}-how`} hidden>{t.holdHow}</span>
      </button>
      <span role="status" className="sr-only">{finished ? (done ?? t.stepDone) : state === "asked" ? t.pressAgain : ""}</span>
    </>
  );
}
