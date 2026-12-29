import { cn } from "@bisel/react";
import type { CSSProperties } from "react";

import type { Look, Shape } from "./people.js";

/* What each head is cut from. All of them stand on the same line and look over the same edge. */
const heads: Record<Shape, string> = {
  round: "M50 9C75 9 91 26 91 50S75 91 50 91 9 75 9 50 25 9 50 9Z",
  square: "M30 11H70C82 11 89 18 89 30V70C89 82 82 89 70 89H30C18 89 11 82 11 70V30C11 18 18 11 30 11Z",
  egg: "M50 7C71 7 85 31 85 55S70 92 50 92 15 79 15 55 29 7 50 7Z",
  drop: "M50 92C28 92 10 78 10 58 10 40 24 34 34 24 41 17 44 8 50 8S59 17 66 24C76 34 90 40 90 58 90 78 72 92 50 92Z",
  bun: "M50 12C80 12 92 30 92 55 92 78 80 88 50 88S8 78 8 55C8 30 20 12 50 12Z",
};

const worn: Record<NonNullable<Look["wears"]>, React.ReactNode> = {
  fringe: <path d="M12 46C12 20 30 8 50 8S88 20 88 46C78 44 72 36 68 27 58 40 34 47 12 46Z" className="face-dark" />,
  cap: <><path d="M10 38C10 14 28 5 50 5S90 14 90 38C70 32 30 32 10 38Z" className="face-dark" /><path d="M42 34C62 27 88 30 100 41 101 45 97 46 93 44 78 38 60 38 42 41Z" className="face-deep" /></>,
  band: <path d="M12 33C32 25 68 25 88 33L90 43C68 34 32 34 10 43Z" className="face-pale" />,
  hat: <><path d="M20 24C26 2 74 2 80 24Z" className="face-dark" /><path d="M3 26C30 15 70 15 97 26 99 31 96 34 92 33 68 25 32 25 8 33 4 34 1 31 3 26Z" className="face-deep" /></>,
  bow: <path d="M50 14C41 3 31 2 27 7 24 13 28 22 34 23 41 24 47 20 50 16 53 20 59 24 66 23 72 22 76 13 73 7 69 2 59 3 50 14Z" className="face-pale" />,
  beard: <path d="M9 56C24 62 36 59 41 67 45 71 55 71 59 67 64 59 76 62 91 56 90 78 74 92 50 92S10 78 9 56Z" className="face-dark" />,
  glasses: null,
};

/**
 * Someone, as a button with a face. They look where `gaze` says, from -1 to 1,
 * which is where the light is, as everybody here does.
 */
export function Face({ look: { shape, hue, wears, eyes = "open" }, size, gaze = 0, up = 0, talks, className }: { look: Look; /** In pixels. Without one it's as large as its place. */ size?: number; gaze?: number; up?: number; /** The mouth's own element, for whoever moves it to a voice. */ talks?: React.Ref<SVGEllipseElement>; className?: string }) {
  const wide = eyes === "wide";
  return (
    <svg aria-hidden viewBox="-1 0 102 100" width={size} height={size} className={cn("con-someone", className)} style={{ "--face": hue, "--gaze": eyes === "side" && !gaze ? 1 : gaze, "--up": up } as CSSProperties}>
      <path d={heads[shape]} transform="translate(0 3)" className="face-cast" />
      <path d={heads[shape]} className="face-skin" />
      <path d={heads[shape]} transform="translate(50 50) scale(0.955) translate(-50 -50)" className="face-cut" />
      {wears && worn[wears]}
      <g className="face-look">
        {eyes === "shut" ? (
          <path d="M29 53q6 5 12 0M59 53q6 5 12 0" className="face-line" />
        ) : (
          <g className="face-blink">
            {[35, 65].map((x) => <g key={x}><ellipse cx={x} cy="52" rx={wide ? 7 : 5} ry={wide ? 8 : 6.4} className="face-ink" /><circle cx={x + 1.8} cy={wide ? 48.6 : 49.6} r={wide ? 2.4 : 1.7} className="face-spark" /></g>)}
          </g>
        )}
        {wears === "glasses" && <path d="M22 52a13 13 0 1 0 26 0a13 13 0 1 0-26 0M52 52a13 13 0 1 0 26 0a13 13 0 1 0-26 0M48 50q2-2 4 0" className="face-frame" />}
        <ellipse ref={talks} cx="50" cy="71" rx="5" ry={eyes === "shut" ? 3.4 : 1.6} className={wears === "beard" ? "face-pale" : "face-ink"} />
      </g>
    </svg>
  );
}
