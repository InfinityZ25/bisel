/* A lamp on a table against a wall. Still, wherever one is shown; stage.tsx makes the big one move. */
import { cn } from "@bisel/react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, type ComponentProps, type CSSProperties, type ReactNode, type Ref } from "react";

import { colourOf, cordOf, woodOf, type Lamp } from "./data.js";
import { css, lightTable, lightWall, rgbOf, toneOf, type Glow } from "./light.js";
import { BOX, BULB, CORD, cordOfPose, drawLamp, FOOT_CUT, FOOT_EDGE, poseOf, rimAt, stemRounds, STRIPS, turns, type Drawing, type Pose } from "./shape.js";

export const useBrowserLayout = typeof document === "undefined" ? useEffect : useLayoutEffect;

/** Its colours, for everything drawn inside. */
export function dyes(lamp: Lamp): CSSProperties {
  const [colour, wood] = [colourOf(lamp.colour), woodOf(lamp.wood)];
  return { "--candil-shade": colour.shade, "--candil-core": colour.core, "--candil-mid": colour.mid, "--candil-far": colour.edge, "--candil-cord": cordOf(lamp.cord).colour, "--candil-wood": wood.base, "--candil-wood-light": wood.light, "--candil-wood-dark": wood.dark } as CSSProperties;
}


/** Puts a new shape into a picture that's already there. */
export function reshape(root: Element, pose: Pose) {
  const drawing = drawLamp(pose);
  const rim = rimAt(pose);
  for (const part of root.querySelectorAll<SVGElement>("[data-d]")) part.setAttribute("d", drawing[part.dataset.d!]);
  for (const part of root.querySelectorAll<SVGElement>("[data-rides]")) part.setAttribute("transform", `translate(0 ${-rim})`);
  const top = root.querySelector("[data-falls]");
  top?.setAttribute("y1", String(-rim));
  const { style } = root.querySelector<SVGElement>("svg.candil-lamp")!;
  style.setProperty("--cloth", String(pose.cone + pose.drum));
  style.setProperty("--steel", String(pose.dome));
  style.setProperty("--glass", String(pose.globe));
}

/** The same name before and after, and it travels from one place to the other. With `trim`, only with as much of its cable as fits in its room. */
export type Travel = { travel?: string; trim?: boolean };
export function LampPicture({ lamp, pose, label, tag, travel, trim, lit, children }: Travel & { lamp: Lamp; pose?: Pose; /** Always on: the shadows on cloth and glass, which its light would hide, aren't drawn. */ lit?: boolean; /** Read out. Without one it's only there to be seen. */ label?: string; /** Tied to the pull cord. */ tag?: ReactNode; children?: ReactNode }) {
  const id = useId();
  const own = useMemo(() => pose ?? poseOf(lamp), [pose, lamp]);
  const drawing: Drawing = useMemo(() => drawLamp(own), [own]);
  const rim = rimAt(own);
  const url = (name: string) => `url("#${id}${name}")`;
  const Line = ({ name, ...props }: { name: string } & React.ComponentProps<"path">) => <path data-d={name} d={drawing[name]} {...props} />;
  const shaded = !lit || own.dome > 0;
  const pull = { top: CORD.y - rim, bottom: CORD.y - rim + cordOfPose(own) };
  return (
    <div className="candil-stand" style={travel ? { viewTransitionName: travel, clipPath: trim ? "inset(0 max(0px, 320 * var(--u) - 50cqw))" : undefined } : undefined}>
      <svg viewBox={BOX} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className="candil-lamp" style={{ "--cloth": own.cone + own.drum, "--steel": own.dome, "--glass": own.globe } as CSSProperties}>
        <defs>
          <clipPath id={`${id}shade`}>{Line({ name: "shade" })}</clipPath>
          <clipPath id={`${id}stem`}>{Line({ name: "stem" })}</clipPath>
          <radialGradient id={`${id}lit`} gradientUnits="userSpaceOnUse" cx="0" cy={-BULB} r="172">
            <stop offset="0" className="candil-stop-heart" />
            <stop offset="0.2" className="candil-stop-core" />
            <stop offset="0.43" className="candil-stop-near" />
            <stop offset="0.68" className="candil-stop-mid" />
            <stop offset="1" className="candil-stop-far" />
          </radialGradient>
          <linearGradient id={`${id}brass`}>
            <stop offset="0" stopColor="#a07c36" />
            <stop offset="0.32" stopColor="#f0dca0" />
            <stop offset="0.6" stopColor="#c39c4c" />
            <stop offset="1" stopColor="#755722" />
          </linearGradient>
          <linearGradient id={`${id}down`} data-falls gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={-rim} y2="0">
            <stop offset="0" className="candil-stop-tone" stopOpacity="0.75" />
            <stop offset="0.5" className="candil-stop-tone" stopOpacity="0.2" />
            <stop offset="0.8" className="candil-stop-tone" stopOpacity="0.3" />
            <stop offset="1" className="candil-stop-tone" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id={`${id}gleam`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0.07" />
            <stop offset="0.95" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${id}ground`}>
            <stop offset="0.45" stopColor="#1a120a" stopOpacity="0.5" />
            <stop offset="0.7" stopColor="#1a120a" stopOpacity="0.2" />
            <stop offset="1" stopColor="#1a120a" stopOpacity="0" />
          </radialGradient>
          <pattern id={`${id}weave`} width="3" height="3" patternUnits="userSpaceOnUse">
            <path d="M0 .5H3" stroke="#fff" strokeOpacity="0.06" />
            <path d="M.5 0V3" stroke="#2a1c0c" strokeOpacity="0.07" />
          </pattern>
        </defs>

        <g className="candil-ground" fill={url("ground")}>
          <ellipse className="candil-day" cx="92" cy="2" rx="176" ry="17" />
          <ellipse cx="4" cy="6" rx="92" ry="23" />
        </g>
        <path className="candil-cable-shadow" d={CABLE} transform="translate(0 3)" />
        <path className="candil-cable" d={CABLE} />
        <path className="candil-cable-twist" d={CABLE} />

        <g data-rides transform={`translate(0 ${-rim})`}>
          <rect x="-4.5" y="-30" width="9" height="66" fill={url("brass")} />
          <path d="M8 13.5H23a4 4 0 0 1 4 4V19H23V17.5H8Z" fill="#a8843f" />
          <rect x="-10" y="8" width="20" height="16" rx="2.5" fill={url("brass")} />
        </g>
        <g clipPath={url("stem")}>
          {Line({ name: "stem", className: "candil-wood" })}
          <path className="candil-grain" d={GRAIN} />
          {Array.from({ length: STRIPS }, (_, index) => <path key={index} data-d={`shine${index}`} d={drawing[`shine${index}`]} className="candil-shine" />)}
          {Array.from({ length: stemRounds }, (_, index) => <path key={index} data-d={`turned${index}`} d={drawing[`turned${index}`]} fill="#1d0f05" fillOpacity="0.095" />)}
          <path d={FOOT_EDGE} fill="#1d0f05" fillOpacity="0.2" />
          <path d={FOOT_CUT} className="candil-cut" />
          {Line({ name: "stem", className: "candil-veil" })}
          {Line({ name: "stem", className: "candil-falls", fill: url("down") })}
        </g>

        <path data-pull className="candil-cord" d={`M${CORD.x} ${pull.top}V${pull.bottom}`} />
        <g data-bead transform={`translate(${CORD.x} ${pull.bottom})`}>
          {tag}
          <path className="candil-wood" d={BEAD} />
          <path d="M-4.6 -2C-4.6 -5 -3.4 -7.6 -1.6 -8.4C-2.8 -5 -3 1 -2 6C-3.6 4.4 -4.6 1 -4.6 -2Z" fill="#fff" fillOpacity="0.35" />
          <path d="M2 -8.6C5.6 -7 7 -2.6 7 1.4C7 6.4 4 9.6 0 9.6C3.6 6 4 -3 2 -8.6Z" fill="#1d0f05" fillOpacity="0.24" />
          <rect x="-2.6" y="-12.5" width="5.2" height="4.5" rx="1" fill="#c39c4c" />
        </g>

        <g data-shade>
          <g data-rides transform={`translate(0 ${-rim})`}>
            <g className="candil-knob" fill={url("brass")}><rect data-knob x="-2.5" y="0" width="5" height="12" /></g>
            <g clipPath={url("shade")}>
              {Line({ name: "shade", className: "candil-cloth" })}
              {shaded && <>
                <g className="candil-round">{turns.map((turn, index) => <path key={turn} data-d={`round${index}`} d={drawing[`round${index}`]} fillOpacity={turn > 0 ? 0.021 : 0.026} />)}</g>
                <g className="candil-gleam" fill={url("gleam")}>{Array.from({ length: STRIPS * 2 }, (_, index) => <path key={index} data-d={`gleam${index}`} d={drawing[`gleam${index}`]} />)}</g>
              </>}
              {Line({ name: "shade", className: "candil-veil" })}
              {Line({ name: "shade", className: "candil-lit", fill: url("lit") })}
              {Line({ name: "shade", className: "candil-weave", fill: url("weave") })}
              {Line({ name: "hemTop", className: "candil-hem" })}
              {Line({ name: "hemBottom", className: "candil-hem" })}
              {Line({ name: "lip", className: "candil-lip" })}
            </g>
            <path className="candil-collar" d="M-26.5 -4.5Q-26.5 -6.5 -24.5 -6.5H24.5Q26.5 -6.5 26.5 -4.5C26 4 17 8 10 8H-10C-17 8 -26 4 -26.5 -4.5Z" fill={url("brass")} />
          </g>
        </g>
        {children}
      </svg>
    </div>
  );
}

const CABLE = "M-30 -4C-92 -8 -112 27 -170 25S-252 -7 -322 6S-432 35 -524 25S-700 4 -800 12S-1100 30 -1500 16";
/** Boards show their rings where the foot is cut across them. */
const GRAIN = `${[-52, -41, -31, -22, -12.5, -6, 1, 7.5, 13, 24, 33, 44, 54].map((x, index) => `M${x} 20C${x + 1.5} -60 ${x - 2.4 + (index % 3)} -150 ${x + (index % 2)} -250S${x - 1.5} -400 ${x} -520`).join("")}M-20 6C-12 -52 -5 -84 1 -84S14 -50 20 6M-11 8C-7 -34 -3 -54 1 -54S8 -32 11 8M-5 10C-3 -14 -1 -26 1 -26S4 -14 5 10`;
const BEAD = "M0 -9C5 -9 7 -3 7 1.6C7 6.6 4 9.8 0 9.8S-7 6.6 -7 1.6C-7 -3 -5 -9 0 -9Z";

/** Lights the wall and the table of a room for the lamp that's in it. */
export function lightRoom(room: HTMLElement, pose: Pose, tone: Glow["tone"], tint: Glow["tint"]) {
  const [wall, table] = room.querySelectorAll("canvas");
  const lamp = room.querySelector("svg.candil-lamp");
  if (!wall?.clientWidth || !lamp) return;
  const [box, own] = [room.getBoundingClientRect(), lamp.getBoundingClientRect()];
  // As it's laid out, even while the room is being shown larger or smaller on its way somewhere.
  const drawn = box.width / room.offsetWidth || 1;
  const place = { unit: own.width / drawn / 640, middle: (own.left + own.width / 2 - box.left) / drawn };
  const glow = { pose, tone, tint, dark: getComputedStyle(wall).color.replace(/\s/g, "") === "rgb(0,0,0)" };
  lightWall(wall, place, glow);
  lightTable(table, place, glow);
  room.setAttribute("data-lit", "");
}

/** Calls back when the page goes from light to dark, or the room changes size. */
export function watchRoom(room: HTMLElement, changed: () => void) {
  const size = new ResizeObserver(changed);
  size.observe(room);
  const mode = new MutationObserver(changed);
  mode.observe(document.documentElement, { attributes: true, attributeFilter: ["data-appearance"] });
  const scheme = matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", changed);
  return () => {
    size.disconnect();
    mode.disconnect();
    scheme.removeEventListener("change", changed);
  };
}

export type RoomProps = { lamp: Lamp; /** From nothing to all it has. */ level?: number; warmth?: number; ref?: Ref<HTMLDivElement>; /** Over the lamp, where it can be pressed. */ over?: ReactNode; "data-dyes"?: string; "data-measuring"?: boolean } & Pick<ComponentProps<"div">, "className" | "style" | "children">;
/** The wall, the table and the light on them. The lamp goes inside. */
export function Room({ lamp, level = 0.9, warmth = 2700, className, style, ref, children, over, ...props }: RoomProps) {
  return (
    <div ref={ref} className={cn("candil-room", className)} style={{ ...dyes(lamp), "--on": level ? 1 : 0, "--level": level, "--glow": level ? 0.35 + 0.65 * level : 0, "--candil-tone": css(toneOf(warmth)), ...style } as CSSProperties} {...props}>
      <div aria-hidden className="candil-wall"><span className="candil-dusk" /><canvas className="candil-light" /></div>
      <div aria-hidden className="candil-table"><span className="candil-dusk" /><canvas className="candil-light" /></div>
      <div aria-hidden className="candil-front"><span className="candil-dusk" /></div>
      {children}
      {over}
    </div>
  );
}

/** A lamp that stays as it is. */
export function StillLamp({ lamp, label, travel, ...room }: Omit<RoomProps, "children"> & { label?: string } & Pick<Travel, "travel">) {
  const root = useRef<HTMLDivElement>(null);
  const { shade, colour, cord, wood, height } = lamp;
  const warmth = room.warmth ?? 2700;
  useBrowserLayout(() => {
    const light = () => root.current && lightRoom(root.current, poseOf(lamp), toneOf(warmth), rgbOf(colourOf(lamp.colour).mid));
    light();
    return watchRoom(root.current!, light);
  }, [shade, colour, cord, wood, height, warmth]);
  return <Room ref={root} lamp={lamp} {...room}><LampPicture lamp={lamp} label={label} travel={travel} trim lit /></Room>;
}
